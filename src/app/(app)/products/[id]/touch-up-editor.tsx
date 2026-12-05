"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { ImageDTO } from "@/lib/image/dto";
import { Button, cn } from "@/components/ui";

type Mode = "erase" | "restore";
const ZOOMS = [1, 2, 4] as const;
const MAX_UNDO = 20;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/**
 * Full-screen touch-up brush for a cutout.
 * Erase removes leftover background; Restore paints the original photo back
 * in (for parts of the garment the model removed). Works on the full-size
 * matte, which lines up pixel-for-pixel with the original photo.
 */
export function TouchUpEditor({
  image,
  onClose,
  onSaved,
}: {
  image: ImageDTO;
  onClose: () => void;
  onSaved: (image: ImageDTO) => void;
}) {
  const W = image.originalWidth;
  const H = image.originalHeight;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const originalRef = useRef<HTMLImageElement | null>(null);
  const stampRef = useRef<HTMLCanvasElement | null>(null);
  const undoRef = useRef<ImageBitmap[]>([]);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("erase");
  const [brush, setBrush] = useState(40); // diameter in screen px
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]>(1);
  const [showPhoto, setShowPhoto] = useState(false);
  const [fit, setFit] = useState(0);
  const [undoCount, setUndoCount] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const scale = fit * zoom; // screen px per image px

  /* ---------------------------- loading ---------------------------- */

  const drawMatte = useCallback(async () => {
    const [original, matte] = await Promise.all([
      loadImage(image.originalUrl),
      loadImage(image.matteUrl!),
    ]);
    originalRef.current = original;
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(matte, 0, 0);
  }, [H, W, image.matteUrl, image.originalUrl]);

  useEffect(() => {
    let cancelled = false;
    drawMatte()
      .then(() => !cancelled && setLoaded(true))
      .catch((err: Error) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, [drawMatte]);

  // Fit the photo into the available area.
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setFit(Math.max(0.05, Math.min((width - 32) / W, (height - 32) / H)));
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [H, W]);

  // Free undo snapshots when the editor closes.
  useEffect(() => {
    const stack = undoRef.current;
    return () => stack.forEach((b) => b.close());
  }, []);

  /* ---------------------------- painting ---------------------------- */

  function stamp(x: number, y: number) {
    const ctx = canvasRef.current!.getContext("2d")!;
    const r = Math.max(1, brush / 2 / scale);
    const soft = (c: CanvasRenderingContext2D, cx: number, cy: number) => {
      const g = c.createRadialGradient(cx, cy, r * 0.75, cx, cy, r);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
    };

    if (mode === "erase") {
      ctx.globalCompositeOperation = "destination-out";
      soft(ctx, x, y);
      return;
    }

    // Restore: the original photo, seen through a soft round brush.
    const size = Math.ceil(r * 2) + 2;
    const s = (stampRef.current ??= document.createElement("canvas"));
    s.width = size;
    s.height = size;
    const sc = s.getContext("2d")!;
    const ox = x - size / 2;
    const oy = y - size / 2;
    soft(sc, size / 2, size / 2);
    sc.globalCompositeOperation = "source-in";
    sc.drawImage(originalRef.current!, ox, oy, size, size, 0, 0, size, size);
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(s, ox, oy);
  }

  function toImagePoint(e: ReactPointerEvent) {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  function moveCursor(e: ReactPointerEvent) {
    const c = cursorRef.current;
    if (!c) return;
    c.style.transform = `translate(${e.clientX - brush / 2}px, ${e.clientY - brush / 2}px)`;
    c.style.opacity = "1";
  }

  async function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!loaded || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    // Snapshot before the stroke, for undo.
    const snapshot = createImageBitmap(canvasRef.current!);
    const p = toImagePoint(e);
    lastPoint.current = p;
    stamp(p.x, p.y);
    setDirty(true);
    const bitmap = await snapshot;
    undoRef.current.push(bitmap);
    if (undoRef.current.length > MAX_UNDO) undoRef.current.shift()?.close();
    setUndoCount(undoRef.current.length);
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    moveCursor(e);
    const last = lastPoint.current;
    if (!last) return;
    const p = toImagePoint(e);
    // Stamp along the segment so fast strokes have no gaps.
    const step = Math.max(1, brush / 2 / scale / 3);
    const dist = Math.hypot(p.x - last.x, p.y - last.y);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= steps; i++) {
      stamp(last.x + ((p.x - last.x) * i) / steps, last.y + ((p.y - last.y) * i) / steps);
    }
    lastPoint.current = p;
  }

  function endStroke() {
    lastPoint.current = null;
  }

  const undo = useCallback(() => {
    const bitmap = undoRef.current.pop();
    if (!bitmap) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    setUndoCount(undoRef.current.length);
  }, [H, W]);

  async function resetAll() {
    if (!confirm("Discard all touch-ups since you opened the editor?")) return;
    undoRef.current.forEach((b) => b.close());
    undoRef.current = [];
    setUndoCount(0);
    await drawMatte();
    setDirty(false);
  }

  function close() {
    if (dirty && !confirm("Close without saving your touch-ups?")) return;
    onClose();
  }

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvasRef.current!.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not export"))), "image/png"),
      );
      const res = await fetch(`/api/images/${image.id}/cutout?source=manual`, {
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        body: blob,
      });
      const body = (await res.json()) as ImageDTO | { error: string };
      if (!res.ok || !("id" in body)) throw new Error(("error" in body && body.error) || "Save failed");
      onSaved(body);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Save failed");
      setSaving(false);
    }
  }

  // Keyboard shortcuts.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (e.key === "e") setMode("erase");
      else if (e.key === "r") setMode("restore");
      else if (e.key === "[") setBrush((b) => Math.max(6, b - 6));
      else if (e.key === "]") setBrush((b) => Math.min(200, b + 6));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  /* ------------------------------ view ------------------------------ */

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background" role="dialog" aria-label="Touch up cutout">
      <div className="m-2 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[22px] bg-night px-4 py-3 text-white sm:m-3 sm:px-5">
        <p className="display text-[1.7rem] leading-none">touch up</p>

        <div className="flex rounded-full border border-white/40 p-1" role="radiogroup" aria-label="Brush">
          {(["erase", "restore"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "h-8 rounded-full px-4 text-sm transition-colors",
                mode === m ? "bg-white text-foreground" : "text-night-muted hover:text-white",
              )}
            >
              {m === "erase" ? "erase (E)" : "restore (R)"}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-night-muted">
          size
          <input
            type="range"
            min={6}
            max={200}
            value={brush}
            onChange={(e) => setBrush(Number(e.target.value))}
            className="w-28 accent-white"
          />
        </label>

        <div className="flex items-center gap-1 text-sm" aria-label="Zoom">
          {ZOOMS.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              className={cn(
                "h-8 rounded-full px-3 transition-colors",
                zoom === z ? "bg-white text-foreground" : "text-night-muted hover:text-white",
              )}
            >
              {z === 1 ? "fit" : `${z}×`}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-night-muted">
          <input type="checkbox" className="accent-white" checked={showPhoto} onChange={(e) => setShowPhoto(e.target.checked)} />
          show photo behind
        </label>

        <div className="ml-auto flex items-center gap-2">
          <Button variant="inverse-outline" size="sm" onClick={undo} disabled={undoCount === 0}>
            undo
          </Button>
          <Button variant="inverse-outline" size="sm" onClick={resetAll} disabled={!dirty}>
            reset
          </Button>
          <Button variant="inverse-outline" size="sm" onClick={close} disabled={saving}>
            cancel
          </Button>
          <Button variant="inverse" size="sm" onClick={save} disabled={!loaded || !dirty || saving}>
            {saving ? "saving…" : "save"}
          </Button>
        </div>
      </div>

      {saveError ? <p className="mx-2 rounded-2xl bg-surface px-4 py-3 text-[15px] text-danger sm:mx-3">{saveError}</p> : null}

      <div ref={areaRef} className="relative flex-1 overflow-auto">
        {loadError ? (
          <p className="p-6 text-sm text-danger">{loadError}</p>
        ) : (
          <div className="flex min-h-full min-w-full items-center justify-center p-4" style={{ width: "max-content" }}>
            <div
              className="checkerboard relative"
              style={{ width: W * scale || undefined, height: H * scale || undefined }}
            >
              {showPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file route
                <img src={image.originalUrl} alt="" className="absolute inset-0 size-full opacity-35" />
              ) : null}
              <canvas
                ref={canvasRef}
                width={W}
                height={H}
                className="absolute inset-0 size-full touch-none"
                style={{ cursor: "none" }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
                onPointerLeave={() => {
                  if (cursorRef.current) cursorRef.current.style.opacity = "0";
                }}
              />
              {!loaded ? (
                <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">Loading…</div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <p className="px-4 pb-3 text-sm text-muted sm:px-6">
        Erase leftover wall or hooks; Restore paints parts of the garment back in. Zoom in for detail.
        Shortcuts: E / R switch brush, [ and ] change size, Ctrl+Z undo.
      </p>

      {/* Brush outline that follows the pointer */}
      <div
        ref={cursorRef}
        aria-hidden
        className={cn(
          "pointer-events-none fixed top-0 left-0 rounded-full border-2 opacity-0",
          mode === "erase" ? "border-danger" : "border-accent",
        )}
        style={{ width: brush, height: brush, boxShadow: "0 0 0 1px rgba(255,255,255,0.8)" }}
      />
    </div>
  );
}
