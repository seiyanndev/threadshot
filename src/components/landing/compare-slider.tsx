"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * The page's live thing: drag across the real hanging shot to wipe the door
 * away and see Threadshot's cutout underneath. Both images are the same
 * framing, so they line up pixel for pixel. Without script it rests at
 * half and half; the range input gives keyboard and screen-reader control.
 */
export function CompareSlider() {
  const [pos, setPos] = useState(50);

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[22px] bg-soft select-none">
      <Image
        src="/landing/sample-after.jpg"
        alt="The same hoodie after Threadshot: the brick wall is gone, the hanger kept"
        fill
        sizes="(max-width: 1024px) 92vw, 40vw"
        className="object-cover"
      />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Image
          src="/landing/sample-before.jpg"
          alt="A lime green hoodie on a wire hanger against a graffiti brick wall"
          fill
          sizes="(max-width: 1024px) 92vw, 40vw"
          className="object-cover"
        />
      </div>

      {/* divider and handle */}
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `calc(${pos}% - 1px)` }}>
        <span className="absolute top-1/2 left-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1 rounded-full bg-foreground text-lg text-white">
          ← →
        </span>
      </div>

      <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-surface px-3.5 py-1.5 text-sm">
        before
      </span>
      <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-foreground px-3.5 py-1.5 text-sm text-white">
        after
      </span>

      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Drag to compare the photo before and after Threadshot"
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}
