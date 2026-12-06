import { getSessionUser } from "@/lib/auth";
import { hasLocalToken } from "@/lib/api-auth";
import { getBackupStatus, runBackup } from "@/lib/backup";

/** GET: when the last backup ran. POST: back up now. Signed in, or the local token (npm run backup). */
async function allowed(request: Request) {
  return hasLocalToken(request) || Boolean(await getSessionUser());
}

export async function GET(request: Request) {
  if (!(await allowed(request))) return Response.json({ error: "Not signed in" }, { status: 401 });
  return Response.json(await getBackupStatus());
}

export async function POST(request: Request) {
  if (!(await allowed(request))) return Response.json({ error: "Not signed in" }, { status: 401 });
  try {
    return Response.json(await runBackup());
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Backup failed" }, { status: 500 });
  }
}
