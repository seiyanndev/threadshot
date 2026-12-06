"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { cn, Input, Select } from "@/components/ui";
import { saveUsernameAction } from "../../albums/actions";
import {
  DEFAULT_EXPORT,
  EXPORT_BACKGROUNDS,
  EXPORT_WIDTHS,
  exportQuery,
  type ExportOptions,
  cleanWatermark,
  sanitiseExportOptions,
  WATERMARK_MAX,
} from "@/lib/image/export-options";

const STORAGE_KEY = "threadshot.listing-look";

/**
 * The listing look (frame, background, shadow, shape, size), remembered in
 * this browser so every product downloads the same way and the shop grid
 * matches. The username printed on the photos is not part of it: it belongs
 * to the account (the shop profile) and comes in as `username`.
 */
export function useListingLook(username: string) {
  const [stored, setStored] = useState<ExportOptions>(DEFAULT_EXPORT);
  const router = useRouter();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const raw = JSON.parse(saved) as { watermark?: unknown };
      // Reading browser storage after hydration; one extra render is fine here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStored(sanitiseExportOptions(raw));
      // Older versions kept the username in this browser: move it to the account once.
      const legacy = cleanWatermark(raw.watermark);
      if (legacy && !username) void saveUsernameAction(legacy).then(() => router.refresh());
    } catch {
      // Unreadable or blocked storage: keep the defaults.
    }
    // Runs once on load; `username` and `router` only matter for the one-time move above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = useCallback((change: Partial<ExportOptions>) => {
    setStored((prev) => {
      const next = { ...prev, ...change, watermark: "" };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage full or blocked: the look still applies on this page.
      }
      return next;
    });
  }, []);

  const look: ExportOptions = { ...stored, watermark: username };
  return [look, update] as const;
}

/** URL of an image's listing photo. `version` changes whenever the cutout does. */
export function listingPhotoUrl(
  imageId: string,
  look: ExportOptions,
  version: string,
  extra: { width?: number; download?: string } = {},
) {
  const q = new URLSearchParams(exportQuery(look, { width: extra.width }));
  q.set("v", version);
  if (extra.download) q.set("download", extra.download);
  return `/api/images/${imageId}/export?${q}`;
}

export function ListingLookPanel({
  look,
  onChange,
}: {
  look: ExportOptions;
  onChange: (change: Partial<ExportOptions>) => void;
}) {
  const preset = EXPORT_BACKGROUNDS.some((b) => b.hex === look.background);

  return (
    <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4 rounded-[22px] bg-soft px-4 py-4 sm:px-5">
      <p className="w-full text-[15px] font-medium sm:w-auto">listing photos</p>

      <Group label="frame">
        <Segmented
          label="Frame"
          value={look.frame}
          options={[
            ["card", "card"],
            ["plain", "plain"],
          ]}
          onChange={(frame) => onChange({ frame })}
        />
      </Group>

      <Group label="background">
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Background">
          {EXPORT_BACKGROUNDS.map((b) => {
            const active = look.background === b.hex;
            return (
              <button
                key={b.hex}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={b.label}
                title={b.label}
                onClick={() => onChange({ background: b.hex })}
                className={cn(
                  "size-8 rounded-full border border-black/15 transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                  active && "ring-2 ring-foreground ring-offset-2 ring-offset-soft",
                )}
                style={{ backgroundColor: `#${b.hex}` }}
              />
            );
          })}
          <CustomColour value={look.background} active={!preset} onChange={(hex) => onChange({ background: hex })} />
        </div>
      </Group>

      <Group label="shadow">
        <Segmented
          label="Shadow"
          value={look.shadow}
          options={[
            ["soft", "soft"],
            ["none", "none"],
          ]}
          onChange={(shadow) => onChange({ shadow })}
        />
      </Group>

      <Group label="shape">
        <Segmented
          label="Shape"
          value={look.shape}
          options={[
            ["square", "square 1:1"],
            ["portrait", "portrait 4:5"],
          ]}
          onChange={(shape) => onChange({ shape })}
        />
      </Group>

      <Group label="measurements">
        <Segmented
          label="Print the measurements"
          value={look.caption ? "on" : "off"}
          options={[
            ["on", "on"],
            ["off", "off"],
          ]}
          onChange={(v) => onChange({ caption: v === "on" })}
        />
      </Group>

      <Group label="username">
        <UsernameField username={look.watermark} />
      </Group>

      <Group label="size">
        <Select
          compact
          aria-label="Size"
          value={look.width}
          onChange={(e) => onChange({ width: Number(e.target.value) })}
        >
          {EXPORT_WIDTHS.map((w) => (
            <option key={w} value={w}>
              {w} px
            </option>
          ))}
        </Select>
      </Group>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-muted">{label}</span>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<[T, string]>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex rounded-full bg-surface p-1 text-sm" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "h-7 rounded-full px-3 transition-colors focus-visible:outline-2 focus-visible:outline-foreground",
            value === v ? "bg-foreground text-white" : "text-muted hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Any colour (a brand colour, say). Applied once the picker settles, not on every drag step. */
function CustomColour({
  value,
  active,
  onChange,
}: {
  value: string;
  active: boolean;
  onChange: (hex: string) => void;
}) {
  const [draft, setDraft] = useState(`#${value}`);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <label
      title="Custom colour"
      className={cn(
        "relative size-8 cursor-pointer overflow-hidden rounded-full border border-black/15 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground",
        active && "ring-2 ring-foreground ring-offset-2 ring-offset-soft",
      )}
      style={{
        background: active
          ? `#${value}`
          : "conic-gradient(#e85d4a, #f2c14e, #6cc38f, #4a90d9, #9b6bd6, #e85d4a)", /* taste-skill-ignore: a colour-picker swatch */
      }}
    >
      <span className="sr-only">Custom colour</span>
      <input
        type="color"
        value={active ? `#${value}` : draft}
        onChange={(e) => {
          const hex = e.target.value;
          setDraft(hex);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => onChange(hex.slice(1).toLowerCase()), 300);
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}

/** The account's username, edited in place: saved to the shop profile when the field is left. */
function UsernameField({ username }: { username: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function save(value: string) {
    const next = cleanWatermark(value);
    if (next === username) return;
    startTransition(async () => {
      await saveUsernameAction(next);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        key={username}
        aria-label="Username, printed on your photos and album websites"
        title="Saved to your account. Also shown on album websites."
        defaultValue={username}
        maxLength={WATERMARK_MAX}
        placeholder="@yourshop"
        spellCheck={false}
        disabled={pending}
        className="h-9 w-44 rounded-full text-sm"
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      {pending ? <span className="text-sm text-muted">saving…</span> : null}
    </div>
  );
}
