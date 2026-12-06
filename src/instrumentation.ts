/** Runs once when the server starts: schedules the daily backup. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startBackupSchedule } = await import("./lib/backup");
    startBackupSchedule();
  }
}
