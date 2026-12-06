import "server-only";
import os from "node:os";
import path from "node:path";
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dataDir, getPglite } from "@/lib/db";

/**
 * Backups of everything that can't be re-created: the database and the
 * uploaded photos. (The AI model in DATA_DIR/models re-downloads itself.)
 *
 * BACKUP_DIR/
 *   db/threadshot-YYYYMMDD-HHMMSS.tar.gz   database snapshots, newest KEEP_SNAPSHOTS kept
 *   files/users/...                        mirror of DATA_DIR/files: new and changed
 *                                          files are added, nothing is deleted, so it
 *                                          holds the photos of every kept snapshot
 *   last-backup.json                       when the last backup ran and how it went
 *
 * The database is dumped from the running PGlite, so a backup is consistent
 * while the app is in use. Restore with `npm run restore` (app stopped).
 */

const KEEP_SNAPSHOTS = 14;
const EVERY_MS = 24 * 60 * 60 * 1000;
const CHECK_MS = 60 * 60 * 1000;

export type BackupStatus = {
  dir: string;
  last: { at: string; snapshot: string; bytes: number; filesCopied: number } | null;
  lastError: { at: string; message: string } | null;
  running: boolean;
};

const state = globalThis as unknown as {
  __threadshotBackup?: Promise<BackupStatus>;
  __threadshotBackupTimer?: ReturnType<typeof setInterval>;
};

export function backupDir() {
  const dir = process.env.BACKUP_DIR?.trim();
  return path.resolve(/*turbopackIgnore: true*/ dir || path.join(os.homedir(), "Threadshot backups"));
}

function statusFile() {
  return path.join(backupDir(), "last-backup.json");
}

export async function getBackupStatus(): Promise<BackupStatus> {
  let saved: Pick<BackupStatus, "last" | "lastError"> = { last: null, lastError: null };
  try {
    saved = JSON.parse(await readFile(statusFile(), "utf8"));
  } catch {
    // No backup yet.
  }
  return { dir: backupDir(), last: saved.last ?? null, lastError: saved.lastError ?? null, running: Boolean(state.__threadshotBackup) };
}

/** Runs a backup now, or joins the one already running. */
export function runBackup(): Promise<BackupStatus> {
  if (!state.__threadshotBackup) {
    state.__threadshotBackup = backup().finally(() => {
      state.__threadshotBackup = undefined;
    });
  }
  return state.__threadshotBackup;
}

async function backup(): Promise<BackupStatus> {
  const dir = backupDir();
  const data = path.resolve(dataDir());
  if (dir === data || dir.startsWith(data + path.sep)) {
    throw new Error("BACKUP_DIR must be outside DATA_DIR");
  }
  const previous = await getBackupStatus();

  try {
    const dbDir = path.join(dir, "db");
    await mkdir(dbDir, { recursive: true });

    // Photos first: a snapshot taken after them never points at a photo the mirror lacks.
    const filesCopied = await mirror(path.join(data, "files"), path.join(dir, "files"));

    const pg = await getPglite();
    const dump = await pg.dumpDataDir("gzip");
    const bytes = Buffer.from(await dump.arrayBuffer());
    const name = `threadshot-${stamp(new Date())}.tar.gz`;
    const tmp = path.join(dbDir, `${name}.partial`);
    await writeFile(tmp, bytes);
    await rename(tmp, path.join(dbDir, name));
    await prune(dbDir);

    const last = { at: new Date().toISOString(), snapshot: name, bytes: bytes.length, filesCopied };
    await writeFile(statusFile(), JSON.stringify({ last, lastError: null }, null, 2));
    return { dir, last, lastError: null, running: false };
  } catch (err) {
    const lastError = { at: new Date().toISOString(), message: err instanceof Error ? err.message : String(err) };
    await mkdir(dir, { recursive: true }).catch(() => {});
    await writeFile(statusFile(), JSON.stringify({ last: previous.last, lastError }, null, 2)).catch(() => {});
    throw err;
  }
}

/** Copies files that are new or changed from `from` into `to`. Returns how many were copied. */
async function mirror(from: string, to: string): Promise<number> {
  let entries;
  try {
    entries = await readdir(from, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return 0;
    throw err;
  }
  await mkdir(to, { recursive: true });
  let copied = 0;
  for (const entry of entries) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copied += await mirror(src, dest);
    } else if (entry.isFile()) {
      const [a, b] = await Promise.all([stat(src), stat(dest).catch(() => null)]);
      if (!b || b.size !== a.size || b.mtimeMs < a.mtimeMs) {
        await copyFile(src, dest);
        copied++;
      }
    }
  }
  return copied;
}

async function prune(dbDir: string) {
  const snapshots = (await readdir(dbDir)).filter((f) => /^threadshot-\d{8}-\d{6}\.tar\.gz$/.test(f)).sort();
  for (const old of snapshots.slice(0, Math.max(0, snapshots.length - KEEP_SNAPSHOTS))) {
    await rm(path.join(dbDir, old), { force: true });
  }
}

function stamp(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/**
 * Backs up once a day while the app runs: checks hourly (and shortly after
 * start) whether the last good backup is more than a day old.
 */
export function startBackupSchedule() {
  if (process.env.BACKUP_DISABLED === "true" || state.__threadshotBackupTimer) return;
  const check = async () => {
    const { last } = await getBackupStatus();
    if (last && Date.now() - Date.parse(last.at) < EVERY_MS) return;
    try {
      const done = await runBackup();
      console.log(`[backup] saved ${done.last?.snapshot} to ${done.dir}`);
    } catch (err) {
      console.error("[backup] failed:", err);
    }
  };
  setTimeout(check, 60_000).unref();
  state.__threadshotBackupTimer = setInterval(check, CHECK_MS);
  state.__threadshotBackupTimer.unref();
}
