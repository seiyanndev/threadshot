import { connection } from "next/server";
import { getBackupStatus } from "@/lib/backup";
import { BackupNowButton } from "./backup-now-button";

/** "(backed up 3 hours ago · back up now)" in the footer. */
export async function BackupNote() {
  await connection();
  const status = await getBackupStatus();
  const failed = status.lastError && (!status.last || status.lastError.at > status.last.at);
  const text = failed
    ? "last backup failed"
    : status.last
      ? `backed up ${ago(new Date(status.last.at))}`
      : "not backed up yet";

  return (
    <span title={failed ? `${status.lastError!.message}\n${status.dir}` : status.dir}>
      ({text} · <BackupNowButton />)
    </span>
  );
}

function ago(at: Date) {
  const minutes = Math.round((Date.now() - at.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
