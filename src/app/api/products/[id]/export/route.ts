import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { IMAGE_ANGLES } from "@/lib/constants";
import { getProduct, listProductImages } from "@/lib/data/products";
import { renderListingPhoto } from "@/lib/image/export";
import { fileSlug, parseExportOptions } from "@/lib/image/export-options";
import { getFile } from "@/lib/storage";
import { createZip } from "@/lib/zip";

/**
 * Every finished photo of a product as one ZIP of listing photos (JPEG),
 * named <product>-<angle>.jpg in angle order (front, back, side…).
 * Takes the same look options as /api/images/[id]/export:
 * ?bg=ffffff &shadow=soft|none &shape=square|portrait &w=1600
 * &caption=1|0 &mark=threadshot/shop  footer text, as there
 * &png=1  also add the transparent cutouts, in a "transparent" folder
 */
export async function GET(request: Request, ctx: RouteContext<"/api/products/[id]/export">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id } = await ctx.params;
  const product = await getProduct(user.id, id);
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const ready = (await listProductImages(user.id, id))
    .filter((img) => img.status === "ready" && img.cutoutKey)
    .sort((a, b) => IMAGE_ANGLES.indexOf(a.angle) - IMAGE_ANGLES.indexOf(b.angle));
  if (ready.length === 0) {
    return NextResponse.json({ error: "This product has no finished cutouts yet" }, { status: 409 });
  }

  const params = new URL(request.url).searchParams;
  const look = parseExportOptions(params);
  const withPng = params.get("png") === "1";
  const base = fileSlug(product.name);
  const text = { measurements: product.measurements };

  // Two photos with the same angle become front.jpg and front-2.jpg.
  const seen = new Map<string, number>();
  const files: Array<{ name: string; data: Buffer }> = [];
  // One at a time: each render holds a full-size image in memory.
  for (const img of ready) {
    const cutout = await getFile(img.cutoutKey!);
    if (!cutout) continue;
    const n = (seen.get(img.angle) ?? 0) + 1;
    seen.set(img.angle, n);
    const name = `${base}-${img.angle}${n > 1 ? `-${n}` : ""}`;
    try {
      files.push({ name: `${name}.jpg`, data: await renderListingPhoto(cutout, look, text) });
    } catch {
      continue; // an empty cutout: leave it out rather than fail the whole download
    }
    if (withPng) files.push({ name: `transparent/${name}.png`, data: cutout });
  }
  if (files.length === 0) {
    return NextResponse.json({ error: "Could not render any listing photos" }, { status: 422 });
  }

  return new NextResponse(new Uint8Array(createZip(files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${base}-listing-photos.zip"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
