import "server-only";
import sharp, { type OverlayOptions } from "sharp";
import { BODY, DISPLAY, INK, placeItem, roundedRect, textImage, trimToItem } from "@/lib/image/export";

/** Facebook's recommended link-preview size. */
const W = 1200;
const H = 630;

/**
 * The album's link preview (og.jpg): the title and shop on the left, up to
 * three pieces on grey panels on the right, the threadshot wordmark in the
 * corner. Styled like the app's cards.
 */
export async function albumPreview(input: { title: string; shopName: string | null; count: number; cutouts: Buffer[] }) {
  const pad = 40;
  const layers: OverlayOptions[] = [];

  // Right: up to three pieces, each on its own rounded panel.
  const shown = input.cutouts.slice(0, 3);
  const areaX = shown.length ? 520 : W;
  const gap = 14;
  const panelW = shown.length ? Math.floor((W - pad - areaX - gap * (shown.length - 1)) / shown.length) : 0;
  for (let i = 0; i < shown.length; i++) {
    const box = { x: areaX + i * (panelW + gap), y: pad, w: panelW, h: H - 2 * pad };
    layers.push({ input: roundedRect(box.w, box.h, 26, "#ececec", null, W), left: box.x, top: box.y });
    try {
      layers.push(...(await placeItem(await trimToItem(shown[i]), box, W, true)));
    } catch {
      // An empty cutout: leave its panel blank.
    }
  }

  // Left: title (display style), shop and count, wordmark at the bottom.
  const textWidth = areaX - 2 * pad - 20;
  const title = await textImage(input.title.toLowerCase(), DISPLAY, 76, INK, 1, textWidth);
  layers.push({ input: title.data, left: pad, top: pad + 8 });
  const line = [input.shopName, `${input.count} piece${input.count === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
  const sub = await textImage(line, BODY, 26, INK, 0.6, textWidth);
  layers.push({ input: sub.data, left: pad, top: pad + 8 + title.height + 22 });
  const logo = await textImage("threadshot", DISPLAY, 40, INK, 1, textWidth);
  layers.push({ input: logo.data, left: pad, top: H - pad - logo.height });

  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } })
    .composite(layers)
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}
