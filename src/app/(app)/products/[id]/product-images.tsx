"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { IMAGE_ANGLES, type ImageAngle, type ProductCategory } from "@/lib/constants";
import type { ImageDTO } from "@/lib/image/dto";
import { Button, buttonClass, Chip, cn, Paren, Select } from "@/components/ui";
import { ItemDrawing } from "@/components/drawings";
import { DownloadButton } from "@/components/download-button";
import { ZoomImage } from "@/components/zoom-image";
import { ANGLE_LABELS } from "../labels";
import { TouchUpEditor } from "./touch-up-editor";
import { ListingLookPanel, listingPhotoUrl, useListingLook } from "./listing-look";
import { exportQuery, fileSlug, type ExportOptions } from "@/lib/image/export-options";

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

export function ProductImages({
  productId,
  productName,
  username,
  detailsVersion,
  category,
  initialImages,
}: {
  productId: string;
  productName: string;
  /** The account's username, printed on listing photos. */
  username: string;
  /** Changes when the product details (measurements) change, so listing photos (which print them) re-render. */
  detailsVersion: number;
  initialImages: ImageDTO[];
  category: ProductCategory;
}) {
  const [items, setItems] = useState<Item[]>(() => initialImages.map((i) => fromServer(i)));
  const [editing, setEditing] = useState<ImageDTO | null>(null);
  const [engine, setEngine] = useState<EngineState | null>(null);
  const [look, setLook] = useListingLook(username);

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
  const readyCount = items.filter((it) => it.image?.status === "ready").length;

  return (
    <>
      <DropZone onFiles={upload} category={category} />

      <section className="rounded-[28px] bg-surface p-5 sm:p-10">
        {items.length > 0 ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <Paren>photos</Paren>
                <h2 className="display mt-3 text-5xl sm:text-6xl">the cutouts</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Chip>
                  {readyCount} of {items.length} ready
                </Chip>
                {readyCount > 0 ? (
                  <>
                    <DownloadButton
                      href={`/api/products/${productId}/export?${exportQuery(look)}`}
                      className={buttonClass("primary", "sm")}
                    >
                      download all
                    </DownloadButton>
                    <DownloadButton
                      href={`/api/products/${productId}/export?${exportQuery(look)}&png=1`}
                      className={buttonClass("ghost", "sm")}
                    >
                      + pngs
                    </DownloadButton>
                  </>
                ) : null}
              </div>
            </div>
            {firstRun ? (
              <p className="mt-6 max-w-2xl text-[15px] leading-relaxed">
                First run: the background-removal model is being set up on this computer (about 224 MB,
                once). After that each photo takes about a minute. You can leave this page; photos
                keep processing on the server.
              </p>
            ) : null}
            {engine?.state === "error" ? (
              <p className="mt-6 text-[15px] text-danger">Background removal engine failed: {engine.error}</p>
            ) : null}
            {readyCount > 0 ? <ListingLookPanel look={look} onChange={setLook} /> : null}
            <ul className="mt-8 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <ImageCard
                  key={item.key}
                  item={item}
                  engine={engine}
                  look={look}
                  version={detailsVersion}
                  baseName={`${fileSlug(productName)}-${item.image?.angle ?? "photo"}`}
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
      </section>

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
    </>
  );
}

/* ------------------------------------------------------------------ */

function DropZone({
  onFiles,
  category,
}: {
  onFiles: (files: File[]) => void;
  category: ProductCategory;
}) {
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
        "grid items-center gap-8 rounded-[28px] p-6 text-white transition-colors sm:p-10 md:grid-cols-[minmax(0,1fr)_auto]",
        over ? "bg-[#2a2a2a] outline-2 outline-offset-[-10px] outline-white outline-dashed" : "bg-night",
      )}
    >
      <div>
        <Paren tone="dark">upload</Paren>
        <h2 className="display mt-3 max-w-[12ch] text-[clamp(2.75rem,6vw,5.5rem)]">
          {over ? "let go to upload" : "drop your photos here"}
        </h2>
        <div className="mt-8 flex flex-wrap gap-2">
          {["jpg", "png", "webp", "up to 25 mb each", "several at once"].map((t) => (
            <Chip key={t} tone="dark">
              {t}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-row items-center gap-6 md:flex-col md:items-end">
        <ItemDrawing category={category} className="hidden w-44 text-white md:block" fill="var(--night)" />
        <Button variant="inverse" onClick={() => input.current?.click()}>
          choose photos
        </Button>
      </div>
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

const STATUS_LABELS: Record<ImageDTO["status"], string> = {
  uploaded: "not processed",
  processing: "processing",
  ready: "ready",
  failed: "failed",
};

function ImageCard({
  item,
  engine,
  look,
  version,
  baseName,
  onAngle,
  onProcess,
  onTouchUp,
  onDelete,
}: {
  item: Item;
  engine: EngineState | null;
  look: ExportOptions;
  version: number;
  /** File name without extension, e.g. "levis-501-front". */
  baseName: string;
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
  const showingListing = hasCutout && !showOriginal;
  // The cutout's file key changes whenever the cutout does; with the details version, that versions the URL.
  const listing = (extra?: { width?: number; download?: string }) =>
    listingPhotoUrl(image!.id, look, `${image!.cutoutUrl}~${version}`, extra);
  const src = showingListing ? listing({ width: 1080 }) : (image?.originalUrl ?? item.preview ?? undefined);

  return (
    <li className="flex flex-col rounded-[22px] border border-line bg-surface p-2">
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-[16px] bg-soft transition-colors"
        style={showingListing ? { backgroundColor: `#${look.background}` } : undefined}
      >
        {src && !busy ? (
          <ZoomImage
            key={src}
            src={src}
            alt={
              image
                ? `${ANGLE_LABELS[image.angle]} ${showingListing ? "listing photo" : "photo"}`
                : "Photo"
            }
          />
        ) : src ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file route
          <img src={src} alt="Uploading photo" className="size-full object-contain" />
        ) : null}

        {busy ? <BusyOverlay uploading={item.uploading} engine={engine} queuePosition={item.queuePosition} /> : null}

        {hasCutout ? (
          <div className="absolute top-2 left-2 flex rounded-full bg-surface p-1 text-sm" role="radiogroup" aria-label="Show">
            {(["listing", "original"] as const).map((v) => {
              const active = (v === "original") === showOriginal;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setShowOriginal(v === "original")}
                  className={cn(
                    "h-7 rounded-full px-3 transition-colors focus-visible:outline-2 focus-visible:outline-foreground",
                    active ? "bg-foreground text-white" : "text-muted hover:text-foreground",
                  )}
                >
                  {v}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-2 pt-4 pb-2">
        <div className="flex items-center gap-2">
          {image ? (
            <Select compact aria-label="Photo angle" value={image.angle} onChange={(e) => onAngle(e.target.value as ImageAngle)}>
              {IMAGE_ANGLES.map((a) => (
                <option key={a} value={a}>
                  {ANGLE_LABELS[a].toLowerCase()}
                </option>
              ))}
            </Select>
          ) : null}
          {image && !busy ? (
            <Chip className={cn(image.status === "failed" && "border-danger/60 text-danger")}>
              {STATUS_LABELS[image.status]}
            </Chip>
          ) : null}
          {!busy || item.uploadError ? (
            <Button variant="ghost" size="sm" onClick={onDelete} className="ml-auto hover:!bg-danger/10 hover:!text-danger">
              delete
            </Button>
          ) : null}
        </div>

        {item.uploadError ? (
          <p className="text-[15px] text-danger">Upload failed: {item.uploadError}</p>
        ) : image?.status === "failed" ? (
          <p className="text-[15px] text-danger">{image.error ?? "Background removal failed"}</p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {hasCutout ? (
            <>
              <a
                href={listing({ download: `${baseName}.jpg` })}
                className={buttonClass("primary", "sm")}
                title={`Listing photo, ${look.width} px JPG`}
              >
                download
              </a>
              <a
                href={`${image!.cutoutUrl}?download=${encodeURIComponent(`${baseName}.png`)}`}
                className={buttonClass("ghost", "sm")}
                title="Transparent cutout, PNG"
              >
                png
              </a>
            </>
          ) : null}
          {hasCutout && image?.matteUrl ? (
            <Button variant="secondary" size="sm" onClick={onTouchUp}>
              touch up
            </Button>
          ) : null}
          {image && !busy ? (
            <Button
              variant={image.status === "ready" ? "ghost" : "primary"}
              size="sm"
              onClick={onProcess}
              title="Run background removal again"
            >
              {image.status === "failed" ? "retry" : image.status === "uploaded" ? "remove background" : "redo"}
            </Button>
          ) : null}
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
  let label = "removing background…";
  let fraction: number | null = null;
  if (uploading) label = "uploading…";
  else if (queuePosition !== null && queuePosition > 0) label = `waiting, ${queuePosition} ahead…`;
  else if (engine?.state === "downloading") {
    label = "downloading model, first time only…";
    fraction = engine.total ? engine.received / engine.total : null;
  } else if (engine?.state === "loading") label = "starting background removal…";

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-white/85 px-6 text-center">
      <span className="size-7 animate-spin rounded-full border-2 border-foreground/15 border-t-foreground" aria-hidden />
      <p className="text-[15px] font-medium" role="status">
        {label}
      </p>
      {fraction !== null ? (
        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-black/10">
          <div className="h-full bg-foreground transition-[width]" style={{ width: `${Math.round(fraction * 100)}%` }} />
        </div>
      ) : null}
    </div>
  );
}

const TIPS: Array<{ q: string; a: string }> = [
  {
    q: "what should be behind it?",
    a: "A plain wall, door, floor or sheet in a colour that contrasts with the item. Dark jeans on a light floor, white sneakers on a dark one.",
  },
  {
    q: "how should I set it up?",
    a: "Hang tops, jackets and dresses on a slim hanger. Lay jeans, shorts and skirts flat and shoot from above. Stand shoes and bags on a plain floor or table.",
  },
  {
    q: "what light works best?",
    a: "Soft, even light, like daylight from a window. Avoid harsh shadows on the background.",
  },
  {
    q: "how should I frame the shot?",
    a: "Straight on, with the whole item in frame and a little space around it.",
  },
  {
    q: "which shots should I take?",
    a: "A front and a back (for shoes, the side, top and sole), then close-ups of the tag and of any flaw, so buyers know what they are getting.",
  },
  {
    q: "does the hanger matter?",
    a: "If you shoot on a hanger, it is kept in the cutout and the hook it hangs from is removed. A slim, plain one looks best.",
  },
];

function ShootingTips() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
      <div>
        <Paren>tips</Paren>
        <h2 className="display mt-3 text-5xl sm:text-6xl">shoot it so it cuts out clean</h2>
        <p className="mt-6 max-w-md text-[15px] leading-relaxed">
          No photos yet. Drop them in above; each one is cut out on this computer in about a minute.
        </p>
      </div>
      <div className="flex flex-col gap-2.5">
        {TIPS.map((tip) => (
          <details key={tip.q} className="group rounded-[18px] border border-line bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] [&::-webkit-details-marker]:hidden">
              {tip.q}
              <span className="text-2xl leading-none font-light transition-transform group-open:rotate-45" aria-hidden>
                +
              </span>
            </summary>
            <p className="px-5 pb-5 text-[15px] leading-relaxed text-muted">{tip.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
