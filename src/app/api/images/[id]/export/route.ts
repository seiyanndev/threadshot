import { NextResponse } from "next/server";
import { authorizeImage } from "@/lib/api-auth";
import { renderListingPhoto } from "@/lib/image/export";
import { parseExportOptions } from "@/lib/image/export-options";
import { getFile } from "@/lib/storage";

/**
 * The image's cutout as a listing photo (JPEG): trimmed, centred on a
 * solid background, optional soft shadow, square or 4:5.
 * ?bg=ffffff &shadow=soft|none &shape=square|portrait &w=1600
 * &download=name.jpg  save it instead of viewing
 * &v=...              ignored; the page changes it when the cutout changes
 */
export async function GET(request: Request, ctx: RouteContext<"/api/images/[id]/export">) {
  const { id } = await ctx.params;
  const auth = await authorizeImage(request, id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const key = auth.image.cutoutKey;
  const cutout = key ? await getFile(key) : null;
  if (!cutout) return NextResponse.json({ error: "This photo has no cutout yet" }, { status: 409 });

  const params = new URL(request.url).searchParams;
  let jpeg: Buffer;
  try {
    jpeg = await renderListingPhoto(cutout, parseExportOptions(params));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not render the listing photo" },
      { status: 422 },
    );
  }

  const headers = new Headers({
    "Content-Type": "image/jpeg",
    // The URL carries every option plus the cutout's version, so a given URL never changes.
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  });
  const download = params.get("download");
  if (download) {
    headers.set("Content-Disposition", `attachment; filename="${download.replace(/[^\w.-]/g, "_")}"`);
  }
  return new NextResponse(new Uint8Array(jpeg), { headers });
}
