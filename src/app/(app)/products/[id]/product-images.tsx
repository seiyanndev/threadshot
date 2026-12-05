"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { IMAGE_ANGLES, type ImageAngle } from "@/lib/constants";
import type { ImageDTO } from "@/lib/image/dto";
import { Button, buttonClass, cn, Select } from "@/components/ui";
import { ANGLE_LABELS } from "../labels";
import { TouchUpEditor } from "./touch-up-editor";

const ACCEPT = "image/jpeg,image/png,image/webp";
const POLL_MS = 2000;

type EngineState =
  | { state: "idle" | "loading" | "ready" }
  | { state: "downloading"; received: number; total: number | null }
  | { state: "error"; error: string };

type Item = {
  key: string; // server id, or a temporary id while uploading
  image: ImageDTO | null; // null until the upload finishes
  uploading: boolean;
  preview: string | null; // object URL shown while uploading
  uploadError: string | null;
  queuePosition: number | null; // while processing: 0 = running now
};

function fromServer(image: ImageDTO, queuePosition: number | null = null): Item {
  return { key: image.id, image, uploading: false, preview: null, uploadError: null, queuePosition };
}

async function errorMessage(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? `Request failed (${res.status})`;
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "product";
}

export function ProductImages({
  productId,
  productName,
  initialImages,
}: {
  productId: string;
  productName: string;
  initialImages: ImageDTO[];
}) {
  const [items, setItems] = useState<Item[]>(() => initialImages.map((i) => fromServer(i)));
  const [editing, setEditing] = useState<ImageDTO | null>(null);
  const [engine, setEngine] = useState<EngineState | null>(null);

  const patchItem = useCallback((key: string, change: Partial<Item>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...change } : it)));
  }, []);

  /* ------------- background removal runs on the server: poll ------------- */

  const processingIds = items
    .filter((it) => it.image?.status === "processing")
    .map((it) => it.key)
    .join(",");

  useEffect(() => {
    if (!processingIds) return;
    let stopped = false;
    const ids = processingIds.split(",");
    const timer = setInterval(async () => {
      const getJson = (url: string) =>
        fetch(url)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
      const [engineState, ...results] = (await Promise.all([
        getJson("/api/engine"),
        ...ids.map((id) => getJson(`/api/images/${id}`)),
      ])) as [EngineState | null, ...Array<(ImageDTO & { queuePosition: number | null }) | null>];
      if (stopped) return;
      setEngine(engineState);
      setItems((prev) =>
        prev.map((it) => {
          const next = results.find((r) => r?.id === it.key);
          return next ? { ...it, image: next, queuePosition: next.queuePosition } : it;
        }),
      );
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [processingIds]);

  const process = useCallback(
    async (image: ImageDTO) => {
      patchItem(image.id, { image: { ...image, status: "processing", error: null } });
      const res = await fetch(`/api/images/${image.id}/process`, { method: "POST" });
      if (res.ok) {
        const next = (await res.json()) as ImageDTO & { queuePosition: number | null };
        patchItem(image.id, { image: next, queuePosition: next.queuePosition });
      } else {
        patchItem(image.id, { image: { ...image, status: "failed", error: await errorMessage(res) } });
      }
    },
    [patchItem],
  );

  /* ------------------------------ uploads ------------------------------ */

  const nextAngles = useCallback(
    (count: number): ImageAngle[] => {
      const used = new Set(items.map((it) => it.image?.angle).filter(Boolean));
      const order: ImageAngle[] = ["front", "back", "side"];
      const result: ImageAngle[] = [];
      for (let i = 0; i < count; i++) {
        const free = order.find((a) => !used.has(a));
        const angle = free ?? "detail";
        used.add(angle);
        result.push(angle);
      }
      return result;
    },
    [items],
  );

  const upload = useCallback(
    async (files: File[]) => {
      const images = files.filter((f) => ACCEPT.split(",").includes(f.type));
      const rejected = files.length - images.length;
      if (rejected > 0) {
        alert(
          `${rejected} file(s) skipped. Use JPG, PNG or WebP (iPhone: Settings → Camera → Formats → Most Compatible).`,
        );
      }
      if (images.length === 0) return;

      const angles = nextAngles(images.length);
      const pending = images.map((file, i) => ({
        file,
        angle: angles[i],
        key: `tmp-${crypto.randomUUID()}`,
        preview: URL.createObjectURL(file),
      }));

      setItems((prev) => [
        ...prev,
        ...pending.map((p) => ({
          key: p.key,
          image: null,
          uploading: true,
          preview: p.preview,
          uploadError: null,
          queuePosition: null,
        })),
      ]);

      for (const p of pending) {
        const form = new FormData();
        form.set("file", p.file);
        form.set("angle", p.angle);
        try {
          const res = await fetch(`/api/products/${productId}/images`, { method: "POST", body: form });
          if (!res.ok) throw new Error(await errorMessage(res));
          const image = (await res.json()) as ImageDTO;
          URL.revokeObjectURL(p.preview);
          setItems((prev) => prev.map((it) => (it.key === p.key ? fromServer(image) : it)));
        } catch (err) {
          patchItem(p.key, {
            uploading: false,
            uploadError: err instanceof Error ? err.message : "Upload failed",
          });
        }
      }
    },
    [nextAngles, patchItem, productId],
  );

  /* ---------------------------- item actions ---------------------------- */

  async function changeAngle(item: Item, angle: ImageAngle) {
    if (!item.image) return;
    patchItem(item.key, { image: { ...item.image, angle } });
    const res = await fetch(`/api/images/${item.image.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ angle }),
    });
    if (res.ok) patchItem(item.key, { image: (await res.json()) as ImageDTO });
  }

  async function remove(item: Item) {
    if (item.image) {
      if (!confirm("Delete this photo and its cutout?")) return;
      const res = await fetch(`/api/images/${item.image.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        alert(await errorMessage(res));
        return;
      }
    }
    if (item.preview) URL.revokeObjectURL(item.preview);
    setItems((prev) => prev.filter((it) => it.key !== item.key));
  }

  const firstRun = engine?.state === "downloading";

  return (
    <div className="flex flex-col gap-6">
      <DropZone onFiles={upload} />

      {items.length > 0 ? (
        <>
          {firstRun ? (
            <p className="text-sm text-muted">
              First run: the background-removal model is being set up on this computer (about 224 MB,
              once). After that each photo takes about a minute. You can leave this page; photos
              keep processing on the server.
            </p>
          ) : null}
          {engine?.state === "error" ? (
            <p className="text-sm text-danger">Background removal engine failed: {engine.error}</p>
          ) : null}
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <ImageCard
                key={item.key}
                item={item}
                engine={engine}
                downloadName={`${slug(productName)}-${item.image?.angle ?? "photo"}.png`}
                onAngle={(a) => changeAngle(item, a)}
                onProcess={() => item.image && process(item.image)}
                onTouchUp={() => item.image && setEditing(item.image)}
                onDelete={() => remove(item)}
              />
            ))}
          </ul>
        </>
      ) : (
        <ShootingTips />
      )}

      {editing ? (
        <TouchUpEditor
          image={editing}
          onClose={() => setEditing(null)}
          onSaved={(image) => {
            patchItem(image.id, { image });
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function DropZone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    onFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors",
        over ? "border-accent bg-accent/5" : "border-line bg-surface",
      )}
    >
      <svg viewBox="0 0 24 24" className="size-8 text-muted" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
        <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div>
        <p className="font-medium">Drop your hanging shots here</p>
        <p className="mt-1 text-sm text-muted">JPG, PNG or WebP, up to 25 MB each. Several at once is fine.</p>
      </div>
      <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
        Choose photos
      </Button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </div>
  );
}

function ImageCard({
  item,
  engine,
  downloadName,
  onAngle,
  onProcess,
  onTouchUp,
  onDelete,
}: {
  item: Item;
  engine: EngineState | null;
  downloadName: string;
  onAngle: (angle: ImageAngle) => void;
  onProcess: () => void;
  onTouchUp: () => void;
  onDelete: () => void;
}) {
  const [showOriginal, setShowOriginal] = useState(false);
  const { image } = item;
  const processing = image?.status === "processing";
  const busy = item.uploading || processing;
  const hasCutout = Boolean(image?.cutoutUrl) && !busy;
  const src =
    hasCutout && !showOriginal ? image!.cutoutUrl! : (image?.originalUrl ?? item.preview ?? undefined);

  return (
    <li className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className={cn("relative aspect-square", hasCutout && !showOriginal ? "checkerboard" : "bg-background")}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file route
          <img src={src} alt={image ? `${ANGLE_LABELS[image.angle]} photo` : "Uploading photo"} className="size-full object-contain" />
        ) : null}

        {busy ? <BusyOverlay uploading={item.uploading} engine={engine} queuePosition={item.queuePosition} /> : null}

        {hasCutout ? (
          <button
            type="button"
            onClick={() => setShowOriginal((v) => !v)}
            className="absolute top-2 right-2 rounded-md bg-white/90 px-2 py-1 text-xs font-medium shadow-sm hover:bg-white"
          >
            {showOriginal ? "Show cutout" : "Show original"}
          </button>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 border-t border-line p-3">
        {item.uploadError ? (
          <p className="text-sm text-danger">Upload failed: {item.uploadError}</p>
        ) : image?.status === "failed" ? (
          <p className="text-sm text-danger">{image.error ?? "Background removal failed"}</p>
        ) : null}

        <div className="flex items-center gap-2">
          {image ? (
            <Select
              aria-label="Photo angle"
              value={image.angle}
              onChange={(e) => onAngle(e.target.value as ImageAngle)}
              className="h-8 w-28 text-xs"
            >
              {IMAGE_ANGLES.map((a) => (
                <option key={a} value={a}>
                  {ANGLE_LABELS[a]}
                </option>
              ))}
            </Select>
          ) : null}

          <div className="ml-auto flex items-center gap-1">
            {hasCutout && image?.matteUrl ? (
              <Button variant="secondary" size="sm" onClick={onTouchUp}>
                Touch up
              </Button>
            ) : null}
            {hasCutout ? (
              <a href={`${image!.cutoutUrl}?download=${encodeURIComponent(downloadName)}`} className={buttonClass("secondary", "sm")}>
                Download
              </a>
            ) : null}
            {image && !busy ? (
              <Button variant="ghost" size="sm" onClick={onProcess} title="Run background removal again">
                {image.status === "failed" ? "Retry" : image.status === "uploaded" ? "Remove background" : "Redo"}
              </Button>
            ) : null}
            {!busy || item.uploadError ? (
              <Button variant="danger" size="sm" onClick={onDelete}>
                Delete
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

function BusyOverlay({
  uploading,
  engine,
  queuePosition,
}: {
  uploading: boolean;
  engine: EngineState | null;
  queuePosition: number | null;
}) {
  let label = "Removing background…";
  let fraction: number | null = null;
  if (uploading) label = "Uploading…";
  else if (queuePosition !== null && queuePosition > 0) label = `Waiting (${queuePosition} ahead)…`;
  else if (engine?.state === "downloading") {
    label = "Downloading model (first time only)…";
    fraction = engine.total ? engine.received / engine.total : null;
  } else if (engine?.state === "loading") label = "Starting background removal…";

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/70 backdrop-blur-[2px]">
      <span className="size-6 animate-spin rounded-full border-2 border-accent/25 border-t-accent" aria-hidden />
      <p className="text-sm font-medium">{label}</p>
      {fraction !== null ? (
        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-black/10">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(fraction * 100)}%` }} />
        </div>
      ) : null}
    </div>
  );
}

function ShootingTips() {
  return (
    <div className="rounded-lg border border-line bg-surface p-5 text-sm">
      <p className="font-medium">Tips for hanging shots that cut out cleanly</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
        <li>Hang the garment against a plain wall or door that contrasts with its colour.</li>
        <li>Use soft, even light (daylight from a window, no harsh shadows).</li>
        <li>Shoot straight on, at chest height, with the whole garment in frame.</li>
        <li>Add a back shot and a close-up of the print, logo or zip.</li>
        <li>A slim, plain hanger is easiest to remove later.</li>
      </ul>
    </div>
  );
}
