import "server-only";
import sharp from "sharp";
import { refineAlpha } from "./refine";

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB per photo
// HEIC (iPhone default) is not decodable by sharp's prebuilt binaries;
// set the camera to "Most Compatible" or export as JPEG.
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Long edge of stored originals. Enough for 1080×1350 / 1080×1920 exports with room to zoom. */
const ORIGINAL_MAX_EDGE = 2400;

/** Empty space left around the garment after auto-crop, as a fraction of the square side. */
const CUTOUT_PADDING = 0.06;

/** Alpha value (0–255) below which a pixel counts as background when finding the crop box. */
const ALPHA_THRESHOLD = 12;

/**
 * Normalises an uploaded raw photo: applies the camera's EXIF rotation,
 * strips metadata, limits the size, and re-encodes as JPEG.
 */
export async function normaliseOriginal(input: Buffer) {
  const { data, info } = await sharp(input, { failOn: "error" })
    .rotate() // honour EXIF orientation from phone cameras
    .resize({
      width: ORIGINAL_MAX_EDGE,
      height: ORIGINAL_MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  return { data, width: info.width, height: info.height };
}

/**
 * Takes the full-size transparent PNG from background removal (or from the
 * touch-up brush), optionally cleans up its mask, and produces:
 * - matte:  the full-size PNG, aligned with the original (kept for editing)
 * - cutout: cropped to the garment and centred on a square transparent
 *           canvas with even padding, so every product lines up the same
 *           way in mockups.
 */
export async function finishCutout(input: Buffer, options: { refine: boolean }) {
  const { data, info } = await sharp(input, { failOn: "error" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;

  if (options.refine) refineAlpha(data, width, height);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width * channels;
    for (let x = 0; x < width; x++) {
      if (data[row + x * channels + 3] > ALPHA_THRESHOLD) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) {
    throw new Error("No garment found after background removal. Try a photo with more contrast against the wall.");
  }

  const raw = { raw: { width, height, channels } } as const;
  const matte = await sharp(data, raw).png({ compressionLevel: 9 }).toBuffer();

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const side = Math.ceil(Math.max(cropW, cropH) / (1 - CUTOUT_PADDING * 2));
  const left = Math.floor((side - cropW) / 2);
  const top = Math.floor((side - cropH) / 2);

  const cropped = await sharp(data, raw)
    .extract({ left: minX, top: minY, width: cropW, height: cropH })
    .png()
    .toBuffer();

  const cutout = await sharp({
    create: {
      width: side,
      height: side,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: cropped, left, top }])
    .png({ compressionLevel: 9 })
    .toBuffer();

  return { matte, cutout, width: side, height: side };
}
