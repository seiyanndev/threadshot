/**
 * Line drawings in the inspiration's style: one weight of black outline on
 * white fill. They show the app's subject: garments on hangers.
 */

type DrawingProps = { className?: string; stroke?: string; fill?: string };

export function HoodieOnHanger({ className, stroke = "currentColor", fill = "#fff" }: DrawingProps) {
  return (
    <svg viewBox="0 0 200 214" className={className} aria-hidden fill="none" stroke={stroke} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {/* hook */}
      <path d="M100 40V30c0-7 10-9 10-17 0-7-6-10-11-9-4 1-6 5-5 8" />
      {/* hanger bar */}
      <path d="M100 40 40 66h120L100 40Z" />
      {/* hood behind the neck */}
      <path d="M76 64c-4-22 52-22 48 0" fill={fill} />
      {/* body and sleeves */}
      <path
        d="M78 62 52 72c-10 4-14 11-16 21L24 168c-1 8 2 12 10 13l10 1 8-60 2 72c0 6 4 9 10 9h72c6 0 10-3 10-9l2-72 8 60 10-1c8-1 11-5 10-13L164 93c-2-10-6-17-16-21l-26-10c-8 12-36 12-44 0Z"
        fill={fill}
      />
      {/* kangaroo pocket */}
      <path d="M70 160c10-6 50-6 60 0l4 26H66l4-26Z" />
      {/* drawstrings */}
      <path d="M94 70v28M106 70v28" />
      <circle cx="94" cy="100" r="2" fill={stroke} />
      <circle cx="106" cy="100" r="2" fill={stroke} />
      {/* rib at cuffs and hem */}
      <path d="M27 172l17 2M156 174l17-2M54 194h92" />
    </svg>
  );
}

export function JacketOnHanger({ className, stroke = "currentColor", fill = "#fff" }: DrawingProps) {
  return (
    <svg viewBox="0 0 200 214" className={className} aria-hidden fill="none" stroke={stroke} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M100 40V30c0-7 10-9 10-17 0-7-6-10-11-9-4 1-6 5-5 8" />
      <path d="M100 40 40 66h120L100 40Z" />
      {/* stand-up collar */}
      <path d="M80 62V50c12-5 28-5 40 0v12" fill={fill} />
      <path
        d="M80 60 54 70c-10 4-14 11-16 21L26 170c-1 8 2 12 10 13l10 1 8-62 1 74c0 6 4 9 10 9h70c6 0 10-3 10-9l1-74 8 62 10-1c8-1 11-5 10-13L162 91c-2-10-6-17-16-21l-26-10c-8 10-32 10-40 0Z"
        fill={fill}
      />
      {/* zip */}
      <path d="M100 54v150" />
      {/* side stripes, three on each sleeve */}
      <path d="M44 100l-10 66M50 100l-10 68M56 102l-9 66M156 100l10 66M150 100l10 68M144 102l9 66" strokeWidth={1.2} />
      {/* pockets */}
      <path d="M72 150l4 22M128 150l-4 22" />
      <path d="M56 196h88" />
    </svg>
  );
}

/** Four-point outline star, as in the inspiration's closing block. */
export function Sparkle({ className, stroke = "currentColor" }: DrawingProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden fill="none" stroke={stroke} strokeWidth={1.6} strokeLinejoin="round">
      <path d="M24 3c2 12 7 17 21 21-14 3-19 8-21 21-3-13-8-18-21-21 13-4 18-9 21-21Z" />
    </svg>
  );
}
