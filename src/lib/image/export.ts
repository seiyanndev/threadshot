import "server-only";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { exportHeight, type ExportOptions } from "./export-options";

/** Empty space around the item, as a fraction of the shorter side of the area it sits in. */
const MARGIN = 0.08;
/** Alpha (0–255) above which a pixel counts as part of the item when trimming. */
const ALPHA_THRESHOLD = 12;
/** Soft shadow: strength, blur and drop, the last two as fractions of the width. */
const SHADOW_OPACITY = 0.2;
const SHADOW_BLUR = 0.018;
const SHADOW_DROP = 0.012;
/** Text sizes as fractions of the width. */
const LOGO_SIZE = 0.036;
const USER_SIZE = 0.024;
const DETAIL_SIZE = 0.02;

/** The app's colours: the card surface, ink, and the hairline used on light panels. */
const SURFACE = { r: 255, g: 255, b: 255 };
export const INK = "#121212";
const LINE = "#e4e4e2";

// Inter Tight, the app's typeface (SIL Open Font License), as its variable
// font so any weight works. Shipped with the app so the text looks the same
// on every server, whatever fonts it has. Set the way the app sets it:
// alternate letterforms ss01 and cv11, and its weights and tracking.
const FONT = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "src/lib/image/fonts/InterTight-Variable.ttf");
const FEATURES = "ss01, cv11";
export type TextStyle = { weight: number; tracking: number };
/** The app's .display style (the logo, headings): weight 650, tracking -0.055em, lowercase. */
export const DISPLAY: TextStyle = { weight: 650, tracking: -0.055 };
/** Body text: medium, tracked in a little, like the app's labels. */
export const BODY: TextStyle = { weight: 500, tracking: -0.01 };

/** What the photo can print about the product. */
export type ListingText = { measurements: string | null };

export type Box = { x: number; y: number; w: number; h: number };

/**
 * Renders a transparent cutout as a listing photo (JPEG, no metadata):
 * trimmed to the item, centred with an even margin, optional soft shadow,
 * and a footer row: the seller's username (with the measurements under it)
 * on the left, the threadshot wordmark on the right.
 *
 * - card frame: the photo sits on a rounded panel in the chosen colour inside
 *   a white card, like the cards in the app; the footer sits under the panel.
 * - plain frame: edge to edge on the chosen colour, footer along the bottom.
 *
 * Every photo rendered with the same options lines up the same way, so a
 * listing (and a shop) looks consistent.
 */
export async function renderListingPhoto(
  cutoutPng: Buffer,
  o: ExportOptions,
  text?: ListingText,
  /** footer: false leaves out the username, measurements and wordmark (the album website prints them itself). */
  { footer: withFooter = true }: { footer?: boolean } = {},
): Promise<Buffer> {
  const W = o.width;
  const H = exportHeight(o);
  const item = await trimToItem(cutoutPng);
  const colour = hexToRgb(o.background);
  const measurements = o.caption ? (text?.measurements?.replace(/\s*\n\s*/g, " · ").trim() ?? "") : "";

  const card = o.frame === "card";
  const canvas = card ? SURFACE : colour;
  const ink = luminance(canvas) > 0.5 ? INK : "#ffffff";
  const light = luminance(colour) > 0.85;

  // Card: white padding around a rounded panel, footer under it. Plain: the whole photo is the panel.
  const pad = card ? Math.round(W * 0.03) : 0;
  const edge = card ? pad + Math.round(W * 0.012) : Math.round(Math.min(W, H) * MARGIN * 0.75);
  const footer = withFooter ? await footerRow(o.watermark, measurements, ink, W - 2 * edge, W) : null;
  // Without a footer the panel (card) or the item area (plain) runs to the bottom edge.
  const footerGap = !footer ? 0 : card ? Math.round(W * 0.028) : Math.round(W * 0.02);
  const footerTop = footer ? H - (card ? pad : edge) - footer.height : card ? H - pad : H;

  const layers: OverlayOptions[] = [];
  const panel: Box = card
    ? { x: pad, y: pad, w: W - 2 * pad, h: footerTop - footerGap - pad }
    : { x: 0, y: 0, w: W, h: footerTop - footerGap };

  if (card) {
    const radius = Math.round(W * 0.035);
    layers.push({
      input: roundedRect(panel.w, panel.h, radius, rgbHex(colour), light ? LINE : null, W),
      left: panel.x,
      top: panel.y,
    });
    layers.push(...(await placeItem(item, panel, W, o.shadow === "soft")));
  } else {
    // Plain: the margin comes from the whole photo, with the footer row taking the bottom one.
    const m = Math.round(Math.min(W, H) * MARGIN);
    const area = { x: 0, y: 0, w: W, h: footer ? footerTop - footerGap + m : H };
    layers.push(...(await placeItem(item, area, W, o.shadow === "soft", m)));
  }

  // Footer: username over measurements on the left, wordmark on the right, centred on one another.
  if (footer) {
    let y = footerTop + Math.round((footer.height - footer.left.height) / 2);
    for (const line of footer.left.lines) {
      layers.push({ input: line.data, left: edge, top: y });
      y += line.height + footer.left.gap;
    }
    layers.push({
      input: footer.logo.data,
      left: W - edge - footer.logo.width,
      top: footerTop + Math.round((footer.height - footer.logo.height) / 2),
    });
  }

  return sharp({ create: { width: W, height: H, channels: 4, background: { ...canvas, alpha: 1 } } })
    .composite(layers)
    .flatten({ background: canvas })
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
}

/**
 * The footer row: the threadshot wordmark, and opposite it the username over
 * the measurements (wrapping before they reach the wordmark). Either may be empty.
 */
async function footerRow(username: string, measurements: string, ink: string, rowWidth: number, W: number) {
  const logo = await textImage("threadshot", DISPLAY, Math.round(W * LOGO_SIZE), ink, 1, W);
  const width = rowWidth - logo.width - Math.round(W * 0.04);
  const lines = [];
  if (username) lines.push(await textImage(username, BODY, Math.round(W * USER_SIZE), ink, 1, width));
  if (measurements) lines.push(await textImage(measurements, BODY, Math.round(W * DETAIL_SIZE), ink, 0.6, width));
  const gap = Math.round(W * 0.006);
  const height = lines.reduce((sum, l) => sum + l.height, 0) + gap * Math.max(0, lines.length - 1);
  return { logo, left: { lines, gap, height }, height: Math.max(logo.height, height) };
}

/** The cutout cropped to its visible pixels. */
export async function trimToItem(cutoutPng: Buffer) {
  const { data, info } = await sharp(cutoutPng).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = alphaBox(data, info.width, info.height);
  if (!box) throw new Error("This cutout is empty");
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract(box)
    .png()
    .toBuffer();
}

/**
 * The item fitted and centred in `area` with an even margin (by default a
 * share of the area's shorter side; the plain frame passes the photo's),
 * plus its soft shadow.
 */
export async function placeItem(item: Buffer, area: Box, W: number, shadow: boolean, margin?: number) {
  const m = margin ?? Math.round(Math.min(area.w, area.h) * MARGIN);
  const fitW = area.w - 2 * m;
  const fitH = area.h - 2 * m;
  const fitted = await sharp(item)
    .resize(Math.max(1, fitW), Math.max(1, fitH), { fit: "inside", kernel: "lanczos3" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const left = area.x + m + Math.round((fitW - fitted.info.width) / 2);
  const top = area.y + m + Math.round((fitH - fitted.info.height) / 2);
  const layers: OverlayOptions[] = [];

  if (shadow) {
    const alpha = await sharp(fitted.data).extractChannel(3).raw().toBuffer();
    const fw = fitted.info.width;
    const fh = fitted.info.height;
    const pad = Math.ceil(W * SHADOW_BLUR * 3);
    const buffer = Buffer.alloc((fw + 2 * pad) * (fh + 2 * pad) * 4);
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < fw; x++) {
        const a = alpha[y * fw + x];
        if (a === 0) continue;
        const i = ((y + pad) * (fw + 2 * pad) + (x + pad)) * 4;
        buffer[i] = 20;
        buffer[i + 1] = 20;
        buffer[i + 2] = 20;
        buffer[i + 3] = Math.round(a * SHADOW_OPACITY);
      }
    }
    const blurred = await sharp(buffer, { raw: { width: fw + 2 * pad, height: fh + 2 * pad, channels: 4 } })
      .blur(Math.max(0.3, W * SHADOW_BLUR))
      .png()
      .toBuffer();
    layers.push({ input: blurred, left: left - pad, top: top - pad + Math.round(W * SHADOW_DROP) });
  }

  layers.push({ input: fitted.data, left, top });
  return layers;
}

/** A rounded rectangle as an SVG buffer, with an optional hairline border. */
export function roundedRect(w: number, h: number, r: number, fill: string, stroke: string | null, W: number) {
  const sw = stroke ? Math.max(1, Math.round(W / 720)) : 0;
  const half = sw / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<rect x="${half}" y="${half}" width="${w - sw}" height="${h - sw}" rx="${r - half}" ry="${r - half}" fill="${fill}"` +
      (stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : "") +
      `/></svg>`,
  );
}

/** One block of text in Inter Tight as a transparent PNG, word-wrapped to `maxWidth`. */
export async function textImage(
  text: string,
  style: TextStyle,
  size: number,
  colour: string,
  opacity: number,
  maxWidth: number,
) {
  // Pango's letter_spacing is in 1/1024 of a point; sharp renders at 72 dpi, so a point is a pixel.
  const spacing = Math.round(style.tracking * size * 1024);
  const markup =
    `<span foreground="${colour}" fgalpha="${Math.round(opacity * 100)}%" weight="${style.weight}"` +
    ` font_features="${FEATURES}" letter_spacing="${spacing}">${escapeMarkup(text)}</span>`;
  const { data, info } = await sharp({
    text: {
      text: markup,
      font: `Inter Tight ${size}px`,
      fontfile: FONT,
      rgba: true,
      width: Math.max(1, Math.floor(maxWidth)),
      wrap: "word",
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function escapeMarkup(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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

function rgbHex({ r, g, b }: { r: number; g: number; b: number }) {
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** Relative luminance, 0 (black) to 1 (white). */
function luminance({ r, g, b }: { r: number; g: number; b: number }) {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
