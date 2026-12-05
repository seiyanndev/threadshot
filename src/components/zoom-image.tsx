"use client";

import { useRef, useState, type PointerEvent } from "react";
import { cn } from "./ui";

/**
 * Inspect zoom: while a mouse is over the image it is magnified and the
 * magnified spot follows the pointer, so details (print, stitching, cutout
 * edges) can be checked. Touch and pen get the plain image.
 */
export function ZoomImage({
  src,
  alt,
  className,
  zoom = 2.5,
}: {
  src: string;
  alt: string;
  className?: string;
  zoom?: number;
}) {
  const img = useRef<HTMLImageElement>(null);
  const [active, setActive] = useState(false);

  function aim(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !img.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    // Set directly: one style write per move, no re-render.
    img.current.style.transformOrigin = `${x}% ${y}%`;
  }

  return (
    <div
      className={cn("size-full overflow-hidden", active ? "cursor-zoom-out" : "cursor-zoom-in")}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        aim(e);
        setActive(true);
      }}
      onPointerMove={aim}
      onPointerLeave={() => setActive(false)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file route */}
      <img
        ref={img}
        src={src}
        alt={alt}
        draggable={false}
        className={cn("size-full object-contain transition-transform duration-200 ease-out", className)}
        style={{ transform: active ? `scale(${zoom})` : undefined }}
      />
    </div>
  );
}
