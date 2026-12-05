import "server-only";
import { getImage, updateImage } from "@/lib/data/products";
import { getFile } from "@/lib/storage";
import { removeBackground, unloadWhenIdle } from "./birefnet";
import { finishCutout } from "./process";
import { saveCutout } from "./save";

/**
 * Background-removal queue. Photos are processed one at a time: the model
 * uses a lot of memory and CPU, and this keeps the app responsive.
 * The queue lives in memory; images left "processing" by a restart are
 * re-queued the next time anyone asks for their status.
 */

type Job = { userId: string; imageId: string };
type Queue = { pending: Job[]; current: Job | null };

const g = globalThis as unknown as { __threadshotJobs?: Queue };
const queue: Queue = (g.__threadshotJobs ??= { pending: [], current: null });

export function isQueued(imageId: string) {
  return queue.current?.imageId === imageId || queue.pending.some((j) => j.imageId === imageId);
}

/** 0 = running now, 1 = next, ...; null if not queued. */
export function queuePosition(imageId: string): number | null {
  if (queue.current?.imageId === imageId) return 0;
  const i = queue.pending.findIndex((j) => j.imageId === imageId);
  return i === -1 ? null : i + 1;
}

export function enqueueCutout(userId: string, imageId: string) {
  if (isQueued(imageId)) return;
  queue.pending.push({ userId, imageId });
  if (!queue.current) void drain();
}

async function drain() {
  while (queue.pending.length > 0) {
    const job = queue.pending.shift()!;
    queue.current = job;
    try {
      await run(job);
    } catch (err) {
      console.error(`[cutout] ${job.imageId} failed`, err);
      const message = err instanceof Error ? err.message : "Background removal failed";
      await updateImage(job.userId, job.imageId, { status: "failed", error: message }).catch(() => {});
    } finally {
      queue.current = null;
    }
  }
  unloadWhenIdle();
}

async function run({ userId, imageId }: Job) {
  const image = await getImage(userId, imageId);
  if (!image) return; // deleted while waiting
  const photo = await getFile(image.originalKey);
  if (!photo) throw new Error("Original photo is missing");

  const started = Date.now();
  const matte = await removeBackground(photo);
  const finished = await finishCutout(matte, { refine: true });

  // The photo may have been deleted while it was processing.
  const current = await getImage(userId, imageId);
  if (!current) return;
  await saveCutout(current, finished);
  console.log(`[cutout] ${imageId} done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}
