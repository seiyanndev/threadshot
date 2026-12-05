import "server-only";
import path from "node:path";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dataDir } from "@/lib/db";

/**
 * File storage. Local disk for now (DATA_DIR/files); the same four
 * functions can later be backed by Cloudflare R2 / S3 without touching
 * callers. Keys always look like `users/<userId>/...`.
 */

const KEY_PATTERN = /^users\/[A-Za-z0-9_-]+(\/[A-Za-z0-9._-]+)+$/;

function root() {
  return path.join(dataDir(), "files");
}

function resolveKey(key: string) {
  if (!KEY_PATTERN.test(key) || key.split("/").some((p) => p === "." || p === "..")) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return path.join(root(), ...key.split("/"));
}

export function userPrefix(userId: string) {
  return `users/${userId}/`;
}

export function productPrefix(userId: string, productId: string) {
  return `users/${userId}/products/${productId}`;
}

export async function putFile(key: string, data: Buffer) {
  const file = resolveKey(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
}

export async function getFile(key: string): Promise<Buffer | null> {
  try {
    return await readFile(resolveKey(key));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

export async function deleteFile(key: string) {
  await rm(resolveKey(key), { force: true });
}

/** Deletes every file under a prefix such as a product folder. */
export async function deletePrefix(prefix: string) {
  await rm(resolveKey(prefix), { recursive: true, force: true });
}

export function isValidKey(key: string) {
  try {
    resolveKey(key);
    return true;
  } catch {
    return false;
  }
}
