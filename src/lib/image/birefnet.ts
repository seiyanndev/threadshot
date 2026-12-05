import "server-only";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { InferenceSession } from "onnxruntime-node";
import sharp from "sharp";
import { dataDir } from "@/lib/db";

/**
 * Background removal on the server with BiRefNet (lite, Swin-T backbone),
 * an MIT-licensed segmentation model, run on the CPU with ONNX Runtime.
 * Pre/post-processing matches rembg's reference implementation.
 *
 * The model (~224 MB) is downloaded once into DATA_DIR/models.
 */

export const MODEL_URL =
  "https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx";
const MODEL_FILE = "birefnet-lite.onnx";
const SIZE = 1024;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

export type EngineState =
  | { state: "idle" }
  | { state: "downloading"; received: number; total: number | null }
  | { state: "loading" }
  | { state: "ready" }
  | { state: "error"; error: string };

type Engine = {
  status: EngineState;
  session: Promise<InferenceSession> | null;
  idleTimer: ReturnType<typeof setTimeout> | null;
};

const g = globalThis as unknown as { __threadshotEngine?: Engine };
const engine: Engine = (g.__threadshotEngine ??= { status: { state: "idle" }, session: null, idleTimer: null });

export function engineStatus(): EngineState {
  return engine.status;
}

export function modelPath() {
  return path.join(dataDir(), "models", MODEL_FILE);
}

async function fileExists(file: string) {
  try {
    return (await stat(file)).size > 0;
  } catch {
    return false;
  }
}

async function downloadModel(target: string) {
  await mkdir(path.dirname(target), { recursive: true });
  const part = `${target}.download`;
  const res = await fetch(MODEL_URL);
  if (!res.ok || !res.body) throw new Error(`Model download failed (HTTP ${res.status})`);
  const total = Number(res.headers.get("content-length")) || null;
  let received = 0;
  engine.status = { state: "downloading", received, total };
  const body = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream);
  body.on("data", (chunk: Buffer) => {
    received += chunk.length;
    engine.status = { state: "downloading", received, total };
  });
  try {
    await pipeline(body, createWriteStream(part));
  } catch (err) {
    await rm(part, { force: true });
    throw err;
  }
  await rename(part, target);
}

async function createSession() {
  const file = modelPath();
  if (!(await fileExists(file))) await downloadModel(file);
  engine.status = { state: "loading" };
  const ort = await import("onnxruntime-node");
  const session = await ort.InferenceSession.create(file, {
    executionProviders: ["cpu"],
    graphOptimizationLevel: "all",
    // A run peaks at ~3 GB. Without the arena that memory goes back to the
    // OS after each photo instead of staying reserved by the process.
    enableCpuMemArena: false,
    enableMemPattern: false,
    // Leave one core free so the app stays responsive while a photo runs.
    intraOpNumThreads: Math.max(1, os.cpus().length - 1),
  });
  engine.status = { state: "ready" };
  return session;
}

const IDLE_UNLOAD_MS = 2 * 60_000;

/**
 * Unloads the model once no photo has needed it for a while, so the
 * server doesn't hold its memory between batches. Called by the queue
 * when it runs empty; the next photo loads it again (a few seconds).
 */
export function unloadWhenIdle() {
  if (engine.idleTimer) clearTimeout(engine.idleTimer);
  engine.idleTimer = setTimeout(() => {
    engine.idleTimer = null;
    const session = engine.session;
    if (!session) return;
    engine.session = null;
    engine.status = { state: "idle" };
    void session.then((s) => s.release()).catch(() => {});
  }, IDLE_UNLOAD_MS);
  engine.idleTimer.unref?.();
}

function getSession() {
  if (engine.idleTimer) {
    clearTimeout(engine.idleTimer);
    engine.idleTimer = null;
  }
  if (!engine.session) {
    engine.session = createSession().catch((err: unknown) => {
      engine.session = null;
      engine.status = { state: "error", error: err instanceof Error ? err.message : String(err) };
      throw err;
    });
  }
  return engine.session;
}

/**
 * Removes the background from a photo. Returns a full-size RGBA PNG,
 * aligned pixel-for-pixel with the input.
 */
export async function removeBackground(photo: Buffer): Promise<Buffer> {
  const source = sharp(photo).removeAlpha();
  const { width, height } = await source.metadata();
  if (!width || !height) throw new Error("Could not read photo size");

  // 1. Model input: 1024×1024 RGB, scaled by its max value, then ImageNet-normalised (NCHW).
  const { data } = await sharp(photo)
    .removeAlpha()
    .resize(SIZE, SIZE, { fit: "fill", kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let max = 1;
  for (let i = 0; i < data.length; i++) if (data[i] > max) max = data[i];
  const plane = SIZE * SIZE;
  const input = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      input[c * plane + i] = (data[i * 3 + c] / max - MEAN[c]) / STD[c];
    }
  }

  // 2. Inference.
  const session = await getSession();
  const ort = await import("onnxruntime-node");
  const outputs = await session.run({
    [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]),
  });
  const raw = outputs[session.outputNames[0]].data as Float32Array;

  // 3. Sigmoid, then stretch to the full 0–255 range.
  const pred = new Float32Array(plane);
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < plane; i++) {
    const v = 1 / (1 + Math.exp(-raw[i]));
    pred[i] = v;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const range = hi - lo || 1;
  const mask = Buffer.alloc(plane);
  for (let i = 0; i < plane; i++) mask[i] = Math.round(((pred[i] - lo) / range) * 255);

  // 4. Scale the mask back to the photo and use it as the alpha channel.
  // Built from raw buffers: sharp applies removeAlpha() after joinChannel()
  // whatever the call order, which would strip the mask again.
  const alpha = await sharp(mask, { raw: { width: SIZE, height: SIZE, channels: 1 } })
    .resize(width, height, { fit: "fill", kernel: "lanczos3" })
    .extractChannel(0)
    .raw()
    .toBuffer();
  const rgb = await sharp(photo).removeAlpha().raw().toBuffer();
  const pixels = width * height;
  if (alpha.length !== pixels || rgb.length !== pixels * 3) {
    throw new Error("Mask size does not match the photo");
  }
  const rgba = Buffer.alloc(pixels * 4);
  for (let i = 0; i < pixels; i++) {
    rgba[i * 4] = rgb[i * 3];
    rgba[i * 4 + 1] = rgb[i * 3 + 1];
    rgba[i * 4 + 2] = rgb[i * 3 + 2];
    rgba[i * 4 + 3] = alpha[i];
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
}
