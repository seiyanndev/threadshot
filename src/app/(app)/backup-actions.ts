"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { runBackup } from "@/lib/backup";

export async function backupNowAction(): Promise<{ error?: string }> {
  if (!(await getSessionUser())) redirect("/sign-in");
  try {
    await runBackup();
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Backup failed" };
  }
  revalidatePath("/", "layout");
  return {};
}
