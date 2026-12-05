#!/usr/bin/env node
/**
 * Cutout fixing tool for the Claude Code `threadshot-cutout` skill.
 * Run from the project root:
 *
 *   node scripts/cutout.mjs list [search]             products + photos (+ status if the app is running)
 *   node scripts/cutout.mjs preview <id> [x0,y0,x1,y1] cutout on magenta with a % grid -> PNG path
 *   node scripts/cutout.mjs sample <id> x0,y0,x1,y1     colours of the original photo in a region
 *   node scripts/cutout.mjs edit <id> '<ops JSON>'      apply edits to a draft, then preview it
 *   node scripts/cutout.mjs save <id>                   send the draft to the app (replaces the cutout)
 *   node scripts/cutout.mjs discard <id>                throw the draft away
 *   node scripts/cutout.mjs rerun <id>                  re-run background removal in the app
 *
 * <id> is an image id, or a unique prefix of one (as shown by `list`).
 * Coordinates are percentages of the photo: 0,0 top-left, 100,100 bottom-right.
 *
 * Edit ops (a JSON object or array):
 *   {"op":"erase",   "rect":[x0,y0,x1,y1]}            make a region transparent
 *   {"op":"erase",   "poly":[[x,y],[x,y],...]}          ...or a polygon
 *   {"op":"restore", "rect"|"poly": ...}                put the original photo back, fully opaque
 *   {"op":"erase-color", "color":"#rrggbb", "tolerance":40, "rect"|"poly": ...}
 *        clear pixels whose ORIGINAL colour is within `tolerance` (0-441) of `color`;
 *        region optional (default: whole photo)
 *   {"op":"defringe", "color":"#rrggbb", "tolerance":50, "width":6}
 *        like erase-color, but only within `width` px of the background (edge halos)
 *   {"op":"remove-islands"}                             drop small specks not attached to the garment
 *   {"op":"reset"}                                      start the draft again from the saved cutout
 */
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync, mkdirSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";

const ROOT = process.cwd();
const env = loadEnv(path.join(ROOT, ".env.local"));
const DATA = path.resolve(ROOT, env.DATA_DIR ?? ".data");
const FILES = path.join(DATA, "files", "users");
const WORK = path.join(DATA, "work");
const PREVIEWS = path.join(os.tmpdir(), "threadshot-previews");
const BASE_URL = (env.BETTER_AUTH_URL ?? "http://localhost:3100").replace(/\/$/, "");
const TOKEN = env.THREADSHOT_LOCAL_TOKEN;

const [cmd, ...args] = process.argv.slice(2);
try {
  await main();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}

async function main() {
  switch (cmd) {
    case "list":
      return list(args[0]);
    case "preview":
      return preview(findImage(args[0]), args[1] ? parseRect(args[1]) : null, false);
    case "sample":
      return sample(findImage(args[0]), parseRect(required(args[1], "region x0,y0,x1,y1")));
    case "edit":
      return edit(findImage(args[0]), JSON.parse(required(args[1], "ops JSON")));
    case "save":
      return save(findImage(args[0]));
    case "discard":
      return discard(findImage(args[0]));
    case "rerun":
      return rerun(findImage(args[0]));
    default:
      console.log(readFileSync(new URL(import.meta.url), "utf8").split("*/")[0]);
  }
}

/* ------------------------------ lookup ------------------------------ */

function loadEnv(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

function required(v, what) {
  if (!v) throw new Error(`Missing ${what}`);
  return v;
}

function dirs(p) {
  return existsSync(p) ? readdirSync(p).filter((n) => statSync(path.join(p, n)).isDirectory()) : [];
}

function newest(dir, prefix) {
  const files = readdirSync(dir).filter((f) => f.startsWith(prefix) && f.endsWith(".png")).sort();
  return files.length ? path.join(dir, files.at(-1)) : null;
}

function allProducts() {
  const products = [];
  for (const user of dirs(FILES)) {
    const base = path.join(FILES, user, "products");
    for (const id of dirs(base)) {
      const dir = path.join(base, id);
      const manifestFile = path.join(dir, "product.json");
      const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : {};
      const images = dirs(dir).map((imageId) => {
        const imageDir = path.join(dir, imageId);
        return {
          id: imageId,
          dir: imageDir,
          original: path.join(imageDir, "original.jpg"),
          matte: newest(imageDir, "matte-"),
          cutout: newest(imageDir, "cutout-"),
          draft: path.join(WORK, `${imageId}.png`),
        };
      });
      products.push({ id, name: manifest.name ?? "(unnamed product)", manifest, images });
    }
  }
  return products;
}

function findImage(ref) {
  required(ref, "image id");
  const matches = allProducts()
    .flatMap((p) => p.images.map((i) => ({ ...i, product: p })))
    .filter((i) => i.id.startsWith(ref));
  if (matches.length === 0) throw new Error(`No image with id ${ref}`);
  if (matches.length > 1) throw new Error(`Id prefix ${ref} is ambiguous; use more characters`);
  return matches[0];
}

/* ------------------------------ api ------------------------------ */

async function api(method, url, body, headers = {}) {
  if (!TOKEN) throw new Error("THREADSHOT_LOCAL_TOKEN is not set in .env.local");
  let res;
  try {
    res = await fetch(`${BASE_URL}${url}`, {
      method,
      body,
      headers: { "x-threadshot-token": TOKEN, ...headers },
    });
  } catch {
    throw new Error(`Threadshot isn't running at ${BASE_URL}. Start it with: npm run dev`);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json;
}

/* ------------------------------ commands ------------------------------ */

async function list(search) {
  const q = search?.toLowerCase();
  const products = allProducts().filter(
    (p) => !q || [p.name, p.manifest.category, p.manifest.color].join(" ").toLowerCase().includes(q),
  );
  if (products.length === 0) return console.log(q ? `No product matches "${search}".` : "No products yet.");

  for (const p of products) {
    const meta = [p.manifest.category, p.manifest.color].filter(Boolean).join(", ");
    console.log(`${p.name}${meta ? ` (${meta})` : ""}  [product ${p.id.slice(0, 8)}]`);
    for (const img of p.images) {
      let info = "";
      try {
        const s = await api("GET", `/api/images/${img.id}`);
        info = `${s.angle}, ${s.status}${s.error ? ` (${s.error})` : ""}`;
      } catch (err) {
        info = `${img.matte ? "has cutout" : "no cutout yet"} (status unavailable: ${err.message})`;
      }
      const draft = existsSync(img.draft) ? ", UNSAVED DRAFT" : "";
      console.log(`  - image ${img.id.slice(0, 8)}: ${info}${draft}`);
    }
  }
}

async function loadLayers(img) {
  const { data: orig, info } = await sharp(img.original).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const source = existsSync(img.draft) ? img.draft : img.matte;
  if (!source) throw new Error("This photo has no cutout yet. Wait for processing, or run `rerun`.");
  const { data: rgba, info: mi } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (mi.width !== W || mi.height !== H) throw new Error("Cutout and original sizes differ");
  return { W, H, orig, rgba, fromDraft: source === img.draft };
}

async function preview(img, crop, fromEdit) {
  const { W, H, rgba, fromDraft } = await loadLayers(img);
  // Bright magenta shows any leftover background, halo or hole at a glance.
  let image = sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).flatten({ background: "#ff00ff" });
  let region = { left: 0, top: 0, width: W, height: H };
  let pct = [0, 0, 100, 100];
  if (crop) {
    pct = crop;
    region = rectPx(crop, W, H);
    image = image.extract(region);
  }
  const outW = Math.min(1100, Math.max(600, region.width));
  const outH = Math.round((region.height / region.width) * outW);
  const base = await image.resize(outW, outH).png().toBuffer();
  const grid = gridSvg(outW, outH, pct);
  mkdirSync(PREVIEWS, { recursive: true });
  const out = path.join(PREVIEWS, `${img.id.slice(0, 8)}-${crop ? "zoom-" : ""}${Date.now()}.png`);
  await sharp(base).composite([{ input: Buffer.from(grid) }]).png().toFile(out);
  const state = fromDraft ? "draft (unsaved)" : "saved cutout";
  console.log(`${fromEdit ? "" : `Showing ${state}. `}Preview: ${out}`);
  console.log(`Photo ${W}x${H}px. Grid lines every ${gridStep(pct)}% of the full photo; labels are % coordinates.`);
}

function gridStep(pct) {
  const span = Math.max(pct[2] - pct[0], pct[3] - pct[1]);
  return span > 50 ? 10 : span > 20 ? 5 : span > 8 ? 2 : 1;
}

function gridSvg(w, h, [x0, y0, x1, y1]) {
  const step = gridStep([x0, y0, x1, y1]);
  const lines = [];
  const label = (x, y, t) =>
    `<text x="${x}" y="${y}" font-family="Arial" font-size="13" font-weight="bold" fill="#000" stroke="#fff" stroke-width="3" paint-order="stroke">${t}</text>`;
  for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step) {
    const x = ((v - x0) / (x1 - x0)) * w;
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#fff" stroke-opacity="0.55" stroke-width="1"/>`);
    lines.push(label(Math.min(x + 2, w - 24), 14, v));
  }
  for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) {
    const y = ((v - y0) / (y1 - y0)) * h;
    lines.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#fff" stroke-opacity="0.55" stroke-width="1"/>`);
    lines.push(label(2, Math.max(y - 2, 26), v));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${lines.join("")}</svg>`;
}

function parseRect(s) {
  const r = s.split(",").map(Number);
  if (r.length !== 4 || r.some((v) => Number.isNaN(v) || v < 0 || v > 100) || r[2] <= r[0] || r[3] <= r[1]) {
    throw new Error(`Bad region "${s}": use x0,y0,x1,y1 in percent, with x1>x0 and y1>y0`);
  }
  return r;
}

function rectPx([x0, y0, x1, y1], W, H) {
  const left = Math.floor((x0 / 100) * W);
  const top = Math.floor((y0 / 100) * H);
  return {
    left,
    top,
    width: Math.max(1, Math.ceil((x1 / 100) * W) - left),
    height: Math.max(1, Math.ceil((y1 / 100) * H) - top),
  };
}

async function sample(img, rect) {
  const { W, H, orig, rgba } = await loadLayers(img);
  const r = rectPx(rect, W, H);
  const groups = { background: [], kept: [] };
  for (let y = r.top; y < r.top + r.height; y++) {
    for (let x = r.left; x < r.left + r.width; x++) {
      const i = y * W + x;
      const px = [orig[i * 3], orig[i * 3 + 1], orig[i * 3 + 2]];
      (rgba[i * 4 + 3] < 128 ? groups.background : groups.kept).push(px);
    }
  }
  const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  const median = (px) => [0, 1, 2].map((c) => px.map((p) => p[c]).sort((a, b) => a - b)[px.length >> 1]);
  console.log(`Region ${rect.join(",")}% = ${r.width}x${r.height}px of the original photo`);
  for (const [name, px] of Object.entries(groups)) {
    if (px.length === 0) {
      console.log(`  ${name}: none`);
      continue;
    }
    // A few dominant colours (coarse buckets), most common first.
    const buckets = new Map();
    for (const p of px) {
      const k = p.map((v) => v >> 5).join(",");
      const b = buckets.get(k) ?? { n: 0, sum: [0, 0, 0] };
      b.n++;
      p.forEach((v, c) => (b.sum[c] += v));
      buckets.set(k, b);
    }
    const top = [...buckets.values()]
      .sort((a, b) => b.n - a.n)
      .slice(0, 4)
      .map((b) => `${hex(b.sum.map((s) => Math.round(s / b.n)))} (${Math.round((b.n / px.length) * 100)}%)`);
    console.log(`  ${name} pixels: ${px.length}, median ${hex(median(px))}; main colours ${top.join(", ")}`);
  }
}

function polygonMask(shape, W, H) {
  // Rasterise a rect/poly (percent coords) to a W*H Uint8 mask via SVG.
  let points;
  if (shape.rect) {
    const [x0, y0, x1, y1] = shape.rect;
    points = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  } else if (shape.poly) {
    points = shape.poly;
  } else {
    return null; // whole photo
  }
  const pts = points.map(([x, y]) => `${(x / 100) * W},${(y / 100) * H}`).join(" ");
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><polygon points="${pts}" fill="#fff"/></svg>`),
  )
    .extractChannel(0)
    .raw()
    .toBuffer();
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) throw new Error(`Bad colour "${hex}", use #rrggbb`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

async function edit(img, ops) {
  ops = Array.isArray(ops) ? ops : [ops];
  if (ops.some((o) => o.op === "reset") && existsSync(img.draft)) unlinkSync(img.draft);
  const { W, H, orig, rgba } = await loadLayers(img);
  const n = W * H;
  const report = [];

  for (const o of ops) {
    if (o.op === "reset") {
      report.push("reset: draft restarted from the saved cutout");
      continue;
    }
    const mask = await polygonMask(o, W, H);
    const inRegion = (i) => !mask || mask[i] > 127;
    let changed = 0;

    if (o.op === "erase") {
      if (!mask) throw new Error("erase needs a rect or poly");
      for (let i = 0; i < n; i++) if (mask[i] > 0 && rgba[i * 4 + 3] > 0) {
        rgba[i * 4 + 3] = Math.round(rgba[i * 4 + 3] * (1 - mask[i] / 255));
        changed++;
      }
    } else if (o.op === "restore") {
      if (!mask) throw new Error("restore needs a rect or poly");
      for (let i = 0; i < n; i++) if (mask[i] > 0) {
        rgba[i * 4] = orig[i * 3];
        rgba[i * 4 + 1] = orig[i * 3 + 1];
        rgba[i * 4 + 2] = orig[i * 3 + 2];
        rgba[i * 4 + 3] = Math.max(rgba[i * 4 + 3], mask[i]);
        changed++;
      }
    } else if (o.op === "erase-color" || o.op === "defringe") {
      const [cr, cg, cb] = hexToRgb(o.color);
      const tol = o.tolerance ?? (o.op === "defringe" ? 50 : 40);
      let near = null;
      if (o.op === "defringe") {
        const width = Math.max(1, Math.min(30, o.width ?? 6));
        near = nearBackground(rgba, W, H, width);
      }
      for (let i = 0; i < n; i++) {
        if (rgba[i * 4 + 3] === 0 || !inRegion(i) || (near && !near[i])) continue;
        const d = Math.hypot(orig[i * 3] - cr, orig[i * 3 + 1] - cg, orig[i * 3 + 2] - cb);
        if (d <= tol) {
          rgba[i * 4 + 3] = 0;
          changed++;
        }
      }
    } else if (o.op === "remove-islands") {
      changed = removeIslands(rgba, W, H);
    } else {
      throw new Error(`Unknown op "${o.op}"`);
    }
    report.push(`${o.op}: ${changed} px changed`);
  }

  mkdirSync(WORK, { recursive: true });
  await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png().toFile(img.draft);
  console.log(report.join("\n"));
  console.log("Draft saved (not yet in the app). Check it, then `save` or keep editing.");
  await preview(img, null, true);
}

function nearBackground(rgba, W, H, r) {
  // Pixels within r px (square) of a transparent pixel.
  const n = W * H;
  const clear = new Uint8Array(n);
  for (let i = 0; i < n; i++) clear[i] = rgba[i * 4 + 3] < 16 ? 1 : 0;
  const tmp = new Uint8Array(n);
  const out = new Uint8Array(n);
  for (let y = 0; y < H; y++) {
    let run = -1e9;
    for (let x = 0; x < W; x++) { if (clear[y * W + x]) run = x; if (x - run <= r) tmp[y * W + x] = 1; }
    run = 1e9;
    for (let x = W - 1; x >= 0; x--) { if (clear[y * W + x]) run = x; if (run - x <= r) tmp[y * W + x] = 1; }
  }
  for (let x = 0; x < W; x++) {
    let run = -1e9;
    for (let y = 0; y < H; y++) { if (tmp[y * W + x]) run = y; if (y - run <= r) out[y * W + x] = 1; }
    run = 1e9;
    for (let y = H - 1; y >= 0; y--) { if (tmp[y * W + x]) run = y; if (run - y <= r) out[y * W + x] = 1; }
  }
  return out;
}

function removeIslands(rgba, W, H) {
  const n = W * H;
  const label = new Int32Array(n).fill(-1);
  const sizes = [];
  const stack = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (label[s] !== -1 || rgba[s * 4 + 3] < 128) continue;
    const id = sizes.length;
    let size = 0;
    let top = 0;
    stack[top++] = s;
    label[s] = id;
    while (top) {
      const p = stack[--top];
      size++;
      const x = p % W;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p >= W ? p - W : -1, p < n - W ? p + W : -1]) {
        if (q >= 0 && label[q] === -1 && rgba[q * 4 + 3] >= 128) {
          label[q] = id;
          stack[top++] = q;
        }
      }
    }
    sizes.push(size);
  }
  if (sizes.length < 2) return 0;
  const largest = Math.max(...sizes);
  let changed = 0;
  for (let i = 0; i < n; i++) {
    const l = label[i];
    if (l >= 0 && sizes[l] < largest * 0.004) {
      rgba[i * 4 + 3] = 0;
      changed++;
    }
  }
  return changed;
}

async function save(img) {
  if (!existsSync(img.draft)) throw new Error("No draft to save. Use `edit` first.");
  const body = readFileSync(img.draft);
  const res = await api("PUT", `/api/images/${img.id}/cutout?source=manual`, body, { "Content-Type": "image/png" });
  unlinkSync(img.draft);
  console.log(`Saved. The app now shows the new cutout (status: ${res.status}).`);
}

function discard(img) {
  if (existsSync(img.draft)) unlinkSync(img.draft);
  console.log("Draft discarded.");
}

async function rerun(img) {
  const res = await api("POST", `/api/images/${img.id}/process`);
  if (existsSync(img.draft)) unlinkSync(img.draft);
  console.log(`Queued for background removal (position ${res.queuePosition ?? "?"}). Check with \`list\`; it takes about a minute.`);
}
