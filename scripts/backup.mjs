#!/usr/bin/env node
/**
 * Threadshot backups, from the command line. Run from the project root:
 *
 *   npm run backup                 back up now (the app must be running; it also
 *                                  backs itself up once a day on its own)
 *   npm run backup -- list         list the saved database snapshots
 *   npm run restore -- latest      restore the newest snapshot (stop the app first)
 *   npm run restore -- <name>      restore a snapshot by name, e.g. threadshot-20261207-093000
 *
 * Restoring keeps the current database as DATA_DIR/pg-before-restore-<time>,
 * so a restore can itself be undone by moving that folder back to DATA_DIR/pg.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const env = { ...loadEnv(path.join(ROOT, ".env.local")), ...process.env };
const DATA = path.resolve(ROOT, env.DATA_DIR || ".data");
const BACKUPS = path.resolve(ROOT, env.BACKUP_DIR?.trim() || path.join(os.homedir(), "Threadshot backups"));
const BASE_URL = (env.BETTER_AUTH_URL || "http://localhost:3100").replace(/\/$/, "");

const [command = "now", arg] = process.argv.slice(2);

try {
  if (command === "now") await backupNow();
  else if (command === "list") list();
  else if (command === "restore") await restore(arg);
  else throw new Error(`Unknown command "${command}". Use: now, list, restore <name|latest>`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

async function backupNow() {
  const token = env.THREADSHOT_LOCAL_TOKEN;
  if (!token) throw new Error("Set THREADSHOT_LOCAL_TOKEN in .env.local first (see .env.example).");
  let res;
  try {
    res = await fetch(`${BASE_URL}/api/backup`, { method: "POST", headers: { "x-threadshot-token": token } });
  } catch {
    throw new Error(`The app isn't running at ${BASE_URL}. Start it with "npm run dev"; backups are made by the app.`);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Backup failed (${res.status})`);
  console.log(`Saved ${body.last.snapshot} (${mb(body.last.bytes)}), ${body.last.filesCopied} new photo files`);
  console.log(`in ${body.dir}`);
}

function snapshots() {
  const dir = path.join(BACKUPS, "db");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^threadshot-\d{8}-\d{6}\.tar\.gz$/.test(f))
    .sort()
    .map((f) => ({ name: f.replace(/\.tar\.gz$/, ""), file: path.join(dir, f) }));
}

function list() {
  const all = snapshots();
  if (all.length === 0) return console.log(`No backups yet in ${BACKUPS}`);
  console.log(`Backups in ${BACKUPS}:`);
  for (const s of all) console.log(`  ${s.name}  ${mb(statSync(s.file).size)}`);
}

async function restore(which) {
  const all = snapshots();
  if (!which) throw new Error('Say which backup: "npm run restore -- latest", or a name from "npm run backup -- list".');
  const snap = which === "latest" ? all.at(-1) : all.find((s) => s.name === which || `${s.name}.tar.gz` === which);
  if (!snap) throw new Error(`No backup "${which}" in ${BACKUPS}. See "npm run backup -- list".`);

  if (await appIsRunning()) {
    throw new Error(`Stop the app first (it's running at ${BASE_URL}); restoring under it would corrupt the database.`);
  }

  const pgDir = path.join(DATA, "pg");
  const keep = path.join(DATA, `pg-before-restore-${stamp(new Date())}`);
  if (existsSync(pgDir)) renameSync(pgDir, keep);

  try {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite(pgDir, { loadDataDir: new Blob([readFileSync(snap.file)]) });
    const { rows } = await db.query("select count(*)::int as n from product");
    await db.close();
    const copied = copyMissing(path.join(BACKUPS, "files"), path.join(DATA, "files"));
    console.log(`Restored ${snap.name}: ${rows[0].n} products, ${copied} photo files put back.`);
    if (existsSync(keep)) console.log(`The database from before is kept in ${keep}`);
  } catch (err) {
    // Put the previous database back untouched.
    if (existsSync(keep)) {
      if (existsSync(pgDir)) renameSync(pgDir, `${pgDir}-failed-${stamp(new Date())}`);
      renameSync(keep, pgDir);
    }
    throw err;
  }
}

/** Copies photo files the data folder is missing; never deletes or overwrites newer ones. */
function copyMissing(from, to) {
  if (!existsSync(from)) return 0;
  mkdirSync(to, { recursive: true });
  let copied = 0;
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copied += copyMissing(src, dest);
    else if (entry.isFile() && !existsSync(dest)) {
      copyFileSync(src, dest);
      copied++;
    }
  }
  return copied;
}

async function appIsRunning() {
  try {
    await fetch(BASE_URL, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

function stamp(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function mb(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function loadEnv(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}
