import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { albumPreview } from "@/lib/album/og";
import { albumSiteHtml, type SitePiece } from "@/lib/album/site";
import { getAlbum, getAlbumProducts, getSellerProfile } from "@/lib/data/albums";
import { renderListingPhoto } from "@/lib/image/export";
import { exportHeight, fileSlug, parseExportOptions } from "@/lib/image/export-options";
import { formatPrice } from "@/lib/price";
import { getFile } from "@/lib/storage";
import { createZip } from "@/lib/zip";

/**
 * An album as a zip, in one of two forms:
 * ?kind=photos  every piece's listing photos, numbered in album order, plus
 *               captions.txt, for uploading to a Facebook album by hand
 * ?kind=site    a small website (index.html, photos/, og.jpg) to upload to a
 *               free static host such as Cloudflare Pages or Netlify
 * Takes the listing look options (bg, shadow, shape, w, frame, caption, mark).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/albums/[id]/export">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id } = await ctx.params;
  const album = await getAlbum(user.id, id);
  if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });

  const params = new URL(request.url).searchParams;
  const kind = params.get("kind") === "site" ? "site" : "photos";
  const look = parseExportOptions(params);
  const pieces = (await getAlbumProducts(user.id, id)).filter((p) => p.photos.length > 0);
  if (pieces.length === 0) {
    return NextResponse.json({ error: "No piece in this album has a finished photo yet" }, { status: 409 });
  }

  const files: Array<{ name: string; data: Buffer }> = [];
  const digits = String(pieces.length).length < 2 ? 2 : String(pieces.length).length;
  const number = (i: number) => String(i + 1).padStart(digits, "0");

  if (kind === "photos") {
    const captions: string[] = [];
    // One photo at a time: each render holds a full-size image in memory.
    for (const [i, { product, photos }] of pieces.entries()) {
      const names: string[] = [];
      for (const [j, photo] of photos.entries()) {
        const cutout = await getFile(photo.cutoutKey!);
        if (!cutout) continue;
        const name = `${number(i)}-${fileSlug(product.name)}-${j + 1}-${photo.angle}.jpg`;
        try {
          files.push({ name, data: await renderListingPhoto(cutout, look, { measurements: product.measurements }) });
          names.push(name);
        } catch {
          // An empty cutout: leave it out.
        }
      }
      captions.push(caption(number(i), product, names));
    }
    files.push({
      name: "captions.txt",
      data: Buffer.from(`${album.title}\n${"=".repeat(album.title.length)}\n\n${captions.join("\n\n")}\n`, "utf8"),
    });
    return zipResponse(files, `${fileSlug(album.title)}-facebook-photos.zip`);
  }

  // The website: photos at 1080 px with no printed footer; the page shows the username and details itself.
  const siteLook = { ...look, width: 1080, caption: false };
  const profile = await getSellerProfile(user.id);
  const sitePieces: SitePiece[] = [];
  const covers: Buffer[] = [];
  for (const [i, { product, photos }] of pieces.entries()) {
    const paths: string[] = [];
    for (const [j, photo] of photos.entries()) {
      const cutout = await getFile(photo.cutoutKey!);
      if (!cutout) continue;
      const name = `photos/${number(i)}-${fileSlug(product.name)}-${j + 1}.jpg`;
      try {
        files.push({ name, data: await renderListingPhoto(cutout, siteLook, undefined, { footer: false }) });
        paths.push(name);
        if (j === 0 && product.status === "available") covers.push(cutout);
      } catch {
        // An empty cutout: leave it out.
      }
    }
    if (paths.length === 0) continue;
    sitePieces.push({
      name: product.name,
      brand: product.brand,
      size: product.size,
      condition: product.condition,
      priceCents: product.priceCents,
      currency: product.currency,
      measurements: product.measurements,
      notes: product.notes,
      status: product.status,
      photos: paths,
    });
  }

  files.push({
    name: "index.html",
    data: Buffer.from(
      albumSiteHtml({
        title: album.title,
        description: album.description,
        siteUrl: album.siteUrl,
        shopName: profile?.shopName ?? null,
        messenger: profile?.messenger ?? null,
        instagram: profile?.instagram ?? null,
        pieces: sitePieces,
        photoSize: { width: siteLook.width, height: exportHeight(siteLook) },
      }),
      "utf8",
    ),
  });
  files.push({
    name: "og.jpg",
    data: await albumPreview({
      title: album.title,
      shopName: profile?.shopName ?? null,
      count: sitePieces.length,
      cutouts: covers,
    }),
  });
  files.push({ name: "README.txt", data: Buffer.from(SITE_README, "utf8") });
  return zipResponse(files, `${fileSlug(album.title)}-website.zip`);
}

function caption(
  n: string,
  p: Awaited<ReturnType<typeof getAlbumProducts>>[number]["product"],
  photos: string[],
) {
  const lines = [`${n}. ${p.name}${p.status !== "available" ? ` (${p.status.toUpperCase()})` : ""}`];
  if (p.priceCents !== null && p.currency) lines.push(`Price: ${formatPrice(p.priceCents, p.currency)}`);
  if (p.brand) lines.push(`Brand: ${p.brand}`);
  if (p.size) lines.push(`Size: ${p.size}`);
  if (p.condition) lines.push(`Condition: ${p.condition.replace(/-/g, " ")}`);
  if (p.measurements) lines.push(`Measurements: ${p.measurements.replace(/\s*\n\s*/g, ", ")}`);
  if (p.notes) lines.push(`Notes: ${p.notes.replace(/\s*\n\s*/g, " ")}`);
  if (photos.length) lines.push(`Photos: ${photos.join(", ")}`);
  return lines.join("\n");
}

function zipResponse(files: Array<{ name: string; data: Buffer }>, name: string) {
  return new NextResponse(new Uint8Array(createZip(files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const SITE_README = `Your album website
==================

This folder is a complete website: index.html, the photos, and og.jpg
(the picture Facebook shows when you share the link).

Put it online for free on Cloudflare Pages:
  1. Sign in at dash.cloudflare.com, open Workers & Pages, choose Create,
     then Pages, then "Upload assets".
  2. Name the project to match the site address you saved in Threadshot
     (december-drop for december-drop.pages.dev), and upload this zip.

Or on Netlify: unzip this file and drag the folder onto
app.netlify.com/drop. Netlify picks a random address; rename the site in
its settings to match the one saved in Threadshot, or save Netlify's
address in Threadshot and download the website again.

When something sells or you change the album, mark it in Threadshot,
download the website again and upload it to the same project.
`;
