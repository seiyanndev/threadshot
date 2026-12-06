"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { backupNowAction } from "./backup-actions";

export function BackupNowButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await backupNowAction();
            setError(result.error ?? null);
            router.refresh();
          })
        }
        className="rounded-sm underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:no-underline"
      >
        {pending ? "backing up…" : "back up now"}
      </button>
      {error ? <span role="alert" className="block text-white">{error}</span> : null}
    </>
  );
}
