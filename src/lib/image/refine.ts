/**
 * Safe clean-up of the alpha mask from background removal:
 *
 * 1. Solid interior: the model is often unsure about light details such as
 *    white sleeve stripes, leaving them semi-transparent (the background
 *    shows through). Mostly-opaque pixels that are not near the outline
 *    are made fully opaque. The outline keeps its soft anti-aliasing.
 * 2. Specks: small islands disconnected from the garment are removed.
 * 3. Pin holes: small transparent holes enclosed by the garment are filled.
 *
 * Leftover wall that the model was confident about (e.g. a wall hook) is
 * fixed by hand with the touch-up brush.
 *
 * Works in place on RGBA pixels.
 */

const CLEAR = 16; // alpha below this counts as background
const SOLIDIFY_FROM = 128; // interior pixels at least this opaque become fully opaque
const OUTLINE_RADIUS = 3; // px from the background that count as outline (left untouched)
const MIN_ISLAND_FRACTION = 0.004; // islands smaller than this share of the main shape are removed
const MAX_HOLE_FRACTION = 0.003; // enclosed holes smaller than this share of the garment are filled

export type RefineStats = { solidified: number; islandsRemoved: number; holesFilled: number };

export function refineAlpha(rgba: Uint8Array, width: number, height: number): RefineStats {
  const n = width * height;
  const stats: RefineStats = { solidified: 0, islandsRemoved: 0, holesFilled: 0 };

  // 1. Solid interior.
  const clear = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (rgba[i * 4 + 3] < CLEAR) clear[i] = 1;
  const nearClear = dilate(clear, width, height, OUTLINE_RADIUS);
  for (let i = 0; i < n; i++) {
    const a = rgba[i * 4 + 3];
    if (a >= SOLIDIFY_FROM && a < 255 && !nearClear[i]) {
      rgba[i * 4 + 3] = 255;
      stats.solidified++;
    }
  }

  // 2. Remove small disconnected islands (specks of wall, shadows).
  const fg = (i: number) => rgba[i * 4 + 3] >= 128;
  const islands = components(fg, width, height);
  if (islands.sizes.length > 1) {
    const largest = Math.max(...islands.sizes);
    const keep = islands.sizes.map((s) => s >= largest * MIN_ISLAND_FRACTION);
    stats.islandsRemoved = keep.filter((k) => !k).length;
    for (let i = 0; i < n; i++) {
      const l = islands.label[i];
      if (l >= 0 && !keep[l]) rgba[i * 4 + 3] = 0;
    }
  }

  // 3. Fill small holes fully enclosed by the garment (e.g. the tip of a
  //    stripe the model dropped). Large enclosed openings stay transparent.
  const garmentArea = islands.sizes.length ? Math.max(...islands.sizes) : 0;
  const holes = components((i) => rgba[i * 4 + 3] < 128, width, height);
  for (let i = 0; i < n; i++) {
    const l = holes.label[i];
    if (l >= 0 && !holes.touchesBorder[l] && holes.sizes[l] < garmentArea * MAX_HOLE_FRACTION) {
      rgba[i * 4 + 3] = 255;
      stats.holesFilled++;
    }
  }

  return stats;
}

/** 4-connected components of the pixels where `inside` is true. */
function components(inside: (i: number) => boolean, width: number, height: number) {
  const n = width * height;
  const label = new Int32Array(n).fill(-1);
  const sizes: number[] = [];
  const touchesBorder: boolean[] = [];
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (label[start] !== -1 || !inside(start)) continue;
    const id = sizes.length;
    let size = 0;
    let border = false;
    let top = 0;
    stack[top++] = start;
    label[start] = id;
    while (top > 0) {
      const p = stack[--top];
      size++;
      const x = p % width;
      const y = (p - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) border = true;
      const push = (q: number) => {
        if (label[q] === -1 && inside(q)) {
          label[q] = id;
          stack[top++] = q;
        }
      };
      if (x > 0) push(p - 1);
      if (x < width - 1) push(p + 1);
      if (y > 0) push(p - width);
      if (y < height - 1) push(p + width);
    }
    sizes.push(size);
    touchesBorder.push(border);
  }
  return { label, sizes, touchesBorder };
}

/** Square dilation of a binary mask (separable max filter). */
function dilate(mask: Uint8Array, width: number, height: number, r: number) {
  const tmp = new Uint8Array(mask.length);
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let v = 0;
      for (let dx = -r; dx <= r && !v; dx++) {
        const xx = x + dx;
        if (xx >= 0 && xx < width && mask[row + xx]) v = 1;
      }
      tmp[row + x] = v;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let v = 0;
      for (let dy = -r; dy <= r && !v; dy++) {
        const yy = y + dy;
        if (yy >= 0 && yy < height && tmp[yy * width + x]) v = 1;
      }
      out[y * width + x] = v;
    }
  }
  return out;
}
