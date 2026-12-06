"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui";

/**
 * A download that takes a while to prepare (a zip rendered on the server).
 * Unlike a plain link it shows that work is happening, with the seconds
 * counting up, can't be started twice, and says so if it fails.
 */
export function DownloadButton({
  href,
  className,
  errorClassName,
  disabled,
  children,
}: {
  href: string;
  className?: string;
  /** For the error line, e.g. a lighter colour on black blocks. */
  errorClassName?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  async function download() {
    setBusy(true);
    setError(null);
    setSeconds(0);
    const started = Date.now();
    timer.current = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500);
    try {
      const res = await fetch(href);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "download.zip";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        onClick={download}
        disabled={busy || disabled}
        aria-busy={busy}
        className={cn(className, (busy || disabled) && "cursor-default opacity-60")}
      >
        {busy ? `preparing… ${seconds}s` : children}
      </button>
      {error ? (
        <span role="alert" className={cn("text-[15px] text-danger", errorClassName)}>
          {error}
        </span>
      ) : null}
    </span>
  );
}
