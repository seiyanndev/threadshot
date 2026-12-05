import "server-only";
import { updateImage } from "@/lib/data/products";
import type { ProductImage } from "@/lib/db/schema";
import { deleteFile, productPrefix, putFile } from "@/lib/storage";
import type { finishCutout } from "./process";

/** Stores a finished matte + cutout for an image and marks it ready. */
export async function saveCutout(
  image: ProductImage,
  finished: Awaited<ReturnType<typeof finishCutout>>,
) {
  // Versioned file names, so browsers never show a cached older version.
  const folder = `${productPrefix(image.userId, image.productId)}/${image.id}`;
  const version = Date.now();
  const matteKey = `${folder}/matte-${version}.png`;
  const cutoutKey = `${folder}/cutout-${version}.png`;
  await putFile(matteKey, finished.matte);
  await putFile(cutoutKey, finished.cutout);

  const row = await updateImage(image.userId, image.id, {
    status: "ready",
    matteKey,
    cutoutKey,
    cutoutWidth: finished.width,
    cutoutHeight: finished.height,
    error: null,
  });

  // Remove the previous version only once the new one is recorded.
  if (row) {
    if (image.matteKey) await deleteFile(image.matteKey);
    if (image.cutoutKey) await deleteFile(image.cutoutKey);
  } else {
    // Image was deleted meanwhile.
    await deleteFile(matteKey);
    await deleteFile(cutoutKey);
  }
  return row;
}
