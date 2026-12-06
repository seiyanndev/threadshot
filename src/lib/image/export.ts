import "server-only";
import sharp, { type OverlayOptions } from "sharp";
import { exportHeight, type ExportOptions } from "./export-options";

/** Empty space around the item, as a fraction of the photo's shorter side. */
const MARGIN = 0.08;
/** Alpha (0–255) above which a pixel counts as part of the item when trimming. */
const ALPHA_THRESHOLD = 12;
/** Soft shadow: strength, blur and drop, the last two as fractions of the width. */
const SHADOW_OPACITY = 0.2;
const SHADOW_BLUR = 0.018;
const SHADOW_DROP = 0.012;

/**
 * Renders a transparent cutout as a listing photo: trimmed to the item,
 * centred with an even margin on a solid background, with an optional
 * soft shadow, as a JPEG with no metadata. Every photo rendered with the
 * same options lines up the same way, so a listing (and a shop) looks
 * consistent.
 */
export async function renderListingPhoto(cutoutPng: Buffer, o: ExportOptions): Promise<Buffer> {
  const W = o.width;
  const H = exportHeight(o);

  // 1. Trim to the item.
  const { data, info } = await sharp(cutoutPng).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = alphaBox(data, info.width, info.height);
  if (!box) throw new Error("This cutout is empty");
  const item = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract(box)
    .png()
    .toBuffer();

  // 2. Fit it inside the margins, centred.
  const m = Math.round(Math.min(W, H) * MARGIN);
  const fitted = await sharp(item)
    .resize(W - 2 * m, H - 2 * m, { fit: "inside", kernel: "lanczos3" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const left = Math.round((W - fitted.info.width) / 2);
  const top = Math.round((H - fitted.info.height) / 2);

  const layers: OverlayOptions[] = [];

  // 3. A soft shadow from the item's own outline, dropped a little.
  if (o.shadow === "soft") {
    const alpha = await sharp(fitted.data).extractChannel(3).raw().toBuffer();
    const fw = fitted.info.width;
    const fh = fitted.info.height;
    const pad = Math.ceil(W * SHADOW_BLUR * 3);
    const shadow = Buffer.alloc((fw + 2 * pad) * (fh + 2 * pad) * 4);
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) {
        const a = alpha[y * fw + x];
        if (a === 0) continue;
        const i = ((y + pad) * (fw + 2 * pad) + (x + pad)) * 4;
        shadow[i] = 20;
        shadow[i + 1] = 20;
        shadow[i + 2] = 20;
        shadow[i + 3] = Math.round(a * SHADOW_OPACITY);
      }
    }
    const blurred = await sharp(shadow, { raw: { width: fw + 2 * pad, height: fh + 2 * pad, channels: 4 } })
      .blur(Math.max(0.3, W * SHADOW_BLUR))
      .png()
      .toBuffer();
    layers.push({
      input: blurred,
      left: left - pad,
      top: top - pad + Math.round(W * SHADOW_DROP),
    });
  }

  layers.push({ input: fitted.data, left, top });

  const bg = hexToRgb(o.background);
  return sharp({ create: { width: W, height: H, channels: 4, background: { ...bg, alpha: 1 } } })
    .composite(layers)
    .flatten({ background: bg })
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

function alphaBox(data: Buffer, width: number, height: number) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > ALPHA_THRESHOLD) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

function hexToRgb(hex: string) {
  const n = parseInt(hex, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
