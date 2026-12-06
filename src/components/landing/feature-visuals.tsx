import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/components/ui";
import { JeansFlat, Sneaker, ToteBag } from "@/components/drawings";

/**
 * The pictures for "what comes back out": small, faithful pieces of
 * Threadshot itself (its checkerboard cutouts, its product grid, its
 * touch-up toolbar, its local engine), with garments drawn in the same
 * hand as the rest of the page. Each sits in a card marked data-reveal;
 * the scene-* classes in globals.css play one change as the card comes in.
 */

type Kind = "hoodie" | "jacket" | "sweater";

const HOOK = "M100 40V30c0-7 10-9 10-17 0-7-6-10-11-9-4 1-6 5-5 8";
const BAR = "M100 40 40 66h120L100 40Z";
const BODY =
  "M78 62 52 72c-10 4-14 11-16 21L24 168c-1 8 2 12 10 13l10 1 8-60 2 72c0 6 4 9 10 9h72c6 0 10-3 10-9l2-72 8 60 10-1c8-1 11-5 10-13L164 93c-2-10-6-17-16-21l-26-10c-8 12-36 12-44 0Z";
const JACKET =
  "M80 60 54 70c-10 4-14 11-16 21L26 170c-1 8 2 12 10 13l10 1 8-62 1 74c0 6 4 9 10 9h70c6 0 10-3 10-9l1-74 8 62 10-1c8-1 11-5 10-13L162 91c-2-10-6-17-16-21l-26-10c-8 10-32 10-40 0Z";

/** A garment on its hanger; `peg` adds the wall hook it hangs from. */
function Garment({
  kind,
  peg,
  className,
}: {
  kind: Kind;
  peg?: "on" | "removed";
  className?: string;
}) {
  return (
    <svg
      viewBox={peg ? "0 -32 200 246" : "0 0 200 214"}
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth={peg ? 2 : 2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {peg === "on" && <Peg />}
      {peg === "removed" && (
        <>
          <g strokeDasharray="3 5" opacity={0.35}>
            <Peg />
          </g>
          <g className="scene-out">
            <Peg />
          </g>
        </>
      )}
      <path d={HOOK} />
      <path d={BAR} />
      {kind === "hoodie" && (
        <>
          <path d="M76 64c-4-22 52-22 48 0" fill="#fff" />
          <path d={BODY} fill="#fff" />
          <path d="M70 160c10-6 50-6 60 0l4 26H66l4-26Z" />
          <path d="M94 70v28M106 70v28" />
          <path d="M27 172l17 2M156 174l17-2M54 194h92" />
        </>
      )}
      {kind === "sweater" && (
        <>
          <path d={BODY} fill="#fff" />
          <path d="M84 64c6 9 26 9 32 0" />
          <path d="M27 172l17 2M156 174l17-2M54 194h92M54 186h92" />
        </>
      )}
      {kind === "jacket" && (
        <>
          <path d="M80 62V50c12-5 28-5 40 0v12" fill="#fff" />
          <path d={JACKET} fill="#fff" />
          <path d="M100 54v150" />
          <path
            d="M44 100l-10 66M50 100l-10 68M156 100l10 66M150 100l10 68"
            strokeWidth={1.4}
          />
          <path d="M72 150l4 22M128 150l-4 22M56 196h88" />
        </>
      )}
    </svg>
  );
}

function Peg() {
  return (
    <>
      <rect x="92" y="-28" width="24" height="12" rx="3" fill="#fff" />
      <path d="M104 -16V7" />
    </>
  );
}

function Tile({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure className="min-w-0 flex-1">
      <div
        className={cn(
          "relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-[16px] px-[12%] pt-[10%] pb-[8%] text-foreground",
          className,
        )}
      >
        {children}
      </div>
      <figcaption className="mt-2.5 text-center text-[14px] text-night-muted">
        {label}
      </figcaption>
    </figure>
  );
}

/* 1. the hanger stays: the photo with its hook, and the cutout without it */
export function HangerVisual() {
  return (
    <div className="flex w-full max-w-[560px] items-center gap-3 sm:gap-5">
      <Tile label="your photo" className="bg-[#c8c7c2]">
        <Garment kind="hoodie" peg="on" className="h-full max-w-full" />
      </Tile>
      <span
        className="mb-7 flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-lg text-foreground"
        aria-hidden
      >
        →
      </span>
      <Tile label="cutout" className="checkerboard">
        <Garment kind="hoodie" peg="removed" className="h-full max-w-full" />
      </Tile>
    </div>
  );
}

/* 2. square and centred: a product grid that lines up by itself */
type GridItem = Kind | "jeans" | "sneaker" | "bag";
const GRID: GridItem[] = ["hoodie", "jeans", "sneaker", "jacket", "bag", "sweater"];

function GridDrawing({ item }: { item: GridItem }) {
  const props = { className: "h-full max-w-full", weight: 2.4 };
  if (item === "jeans") return <JeansFlat {...props} />;
  if (item === "sneaker") return <Sneaker {...props} />;
  if (item === "bag") return <ToteBag {...props} />;
  return <Garment kind={item} className={props.className} />;
}

export function GridVisual() {
  return (
    <div className="grid w-full max-w-[400px] grid-cols-3 gap-2 sm:gap-2.5">
      {GRID.map((item, i) => (
        <div
          key={i}
          className="scene-in relative flex aspect-square items-center justify-center rounded-[12px] bg-soft p-[16%] text-foreground"
          style={{ "--d": i } as CSSProperties}
        >
          <GridDrawing item={item} />
          {i === 0 && (
            <svg
              viewBox="0 0 100 100"
              className="scene-in absolute inset-0 size-full"
              style={{ "--d": 7 } as CSSProperties}
              aria-hidden
              fill="none"
              stroke="currentColor"
              strokeWidth={1.4}
              strokeLinecap="round"
            >
              <path d="M8 18V8h10M82 8h10v10M92 82v10H82M18 92H8V82" />
            </svg>
          )}
        </div>
      ))}
      <p
        className="scene-in col-span-3 mt-2 text-center text-[14px] text-muted"
        style={{ "--d": 8 } as CSSProperties}
      >
        every cutout: 1 : 1, centred, the same margin
      </p>
    </div>
  );
}

/* 3. a brush for the last bit: the touch-up canvas and its toolbar */
export function BrushVisual() {
  return (
    <div className="w-full max-w-[420px]">
      <div className="checkerboard relative aspect-[4/3] overflow-hidden rounded-[16px] text-foreground">
        <div className="absolute inset-0 flex items-center justify-center p-[6%]">
          <Garment kind="jacket" className="h-full" />
        </div>
        {/* a speck of wall the model left by the sleeve */}
        <span
          className="scene-out absolute top-[44%] left-[72%] size-5 rounded-[45%_55%_60%_40%] bg-[#8d8c86]"
          aria-hidden
        />
        {/* the editor's round brush cursor */}
        <span
          className="scene-move absolute top-[44%] left-[72%] -mt-[18px] -ml-[18px] flex size-14 items-center justify-center rounded-full border-2 border-dashed border-foreground"
          style={{ "--from-x": "70px", "--from-y": "60px" } as CSSProperties}
          aria-hidden
        >
          <span className="size-1.5 rounded-full bg-foreground" />
        </span>
      </div>
      <div
        className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[18px] bg-night px-3 py-2.5 text-[14px] text-white"
        aria-hidden
      >
        <span className="flex rounded-full border border-white/40 p-0.5">
          <span className="rounded-full bg-white px-3 py-1 text-foreground">
            erase
          </span>
          <span className="px-3 py-1 text-night-muted">restore</span>
        </span>
        <span className="flex items-center gap-2 text-night-muted">
          size
          <span className="relative h-1 w-14 rounded-full bg-white/25">
            <span className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-white" />
            <span className="absolute top-1/2 left-2/5 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
          </span>
        </span>
        <span className="ml-auto rounded-full border border-white/40 px-3 py-1">
          undo
        </span>
      </div>
    </div>
  );
}

/* 4. nothing leaves your computer: one run of the local engine */
const FACTS: Array<[string, string]> = [
  ["model", "BiRefNet lite"],
  ["on disk", "224 MB"],
  ["uploaded", "0 bytes"],
];

export function LocalVisual() {
  return (
    <div className="w-full max-w-[520px] rounded-[18px] bg-night p-4 text-white sm:p-5">
      <div className="flex items-center justify-between text-[14px] text-night-muted">
        <span>threadshot on this computer</span>
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-white" />
          engine ready
        </span>
      </div>
      <div className="mt-5 flex items-center gap-4">
        <div className="checkerboard flex size-16 shrink-0 items-center justify-center rounded-[12px] p-1.5 text-foreground">
          <Garment kind="hoodie" className="h-full" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-3 text-[15px]">
            <span className="truncate">hoodie-front.jpg</span>
            <span className="text-night-muted tabular-nums">46 s</span>
          </p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="scene-bar h-full w-full rounded-full bg-white" />
          </div>
          <p className="mt-2 text-[14px] text-night-muted">
            background removed, hanger kept
          </p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-2">
        {FACTS.map(([k, v]) => (
          <div key={k} className="rounded-[12px] bg-white/[0.07] px-3 py-2.5">
            <dt className="text-[14px] text-night-muted">{k}</dt>
            <dd className="mt-0.5 text-[15px]">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
