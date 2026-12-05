import { NextResponse } from "next/server";
import sharp from "sharp";
import { authorizeImage } from "@/lib/api-auth";
import { toImageDTO } from "@/lib/image/dto";
import { finishCutout, MAX_UPLOAD_BYTES } from "@/lib/image/process";
import { saveCutout } from "@/lib/image/save";

/**
 * Replaces an image's cutout with a full-size transparent PNG (same size
 * as the original), e.g. from the touch-up brush or the Claude Code cutout
 * skill. Stores it as the matte and re-crops/centres the cutout.
 * Body: the PNG bytes (Content-Type: image/png).
 * ?source=manual (default)  kept exactly as painted
 * ?source=auto              the mask is cleaned up like a fresh model result
 */
export async function PUT(request: Request, ctx: RouteContext<"/api/images/[id]/cutout">) {
  const { id } = await ctx.params;
  const auth = await authorizeImage(request, id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { image } = auth;

  if (request.headers.get("content-type") !== "image/png") {
    return NextResponse.json({ error: "Expected image/png" }, { status: 415 });
  }
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length === 0 || body.length > MAX_UPLOAD_BYTES * 2) {
    return NextResponse.json({ error: "Invalid cutout size" }, { status: 413 });
  }

  // The matte must line up pixel-for-pixel with the original, or the
  // touch-up brush would restore the wrong part of the photo.
  const meta = await sharp(body).metadata().catch(() => null);
  if (!meta || meta.width !== image.originalWidth || meta.height !== image.originalHeight) {
    return NextResponse.json(
      { error: `Cutout must be ${image.originalWidth}×${image.originalHeight}, the size of the original photo` },
      { status: 422 },
    );
  }

  const refine = new URL(request.url).searchParams.get("source") === "auto";
  let finished;
  try {
    finished = await finishCutout(body, { refine });
  } catch (err) {
    // A bad edit must not mark a good image as failed.
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not process cutout" },
      { status: 422 },
    );
  }

  const row = await saveCutout(image, finished);
  if (!row) return NextResponse.json({ error: "Image not found" }, { status: 404 });
  return NextResponse.json(toImageDTO(row));
}
