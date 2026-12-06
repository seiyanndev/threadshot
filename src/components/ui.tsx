import type { ComponentProps, ReactNode } from "react";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/* ------------------------------ buttons ------------------------------ */

type ButtonVariant =
  | "primary" // black pill
  | "secondary" // outlined pill
  | "ghost" // text only
  | "danger" // outlined, red text
  | "inverse" // white pill, for black blocks
  | "inverse-outline"; // white outline, for black blocks
type ButtonSize = "sm" | "md";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-foreground text-white hover:bg-black/80 focus-visible:outline-foreground",
  secondary:
    "border border-line bg-surface text-foreground hover:bg-foreground hover:text-white focus-visible:outline-foreground",
  ghost: "text-muted hover:bg-black/5 hover:text-foreground focus-visible:outline-foreground",
  danger:
    "border border-danger/60 text-danger hover:bg-danger hover:text-white focus-visible:outline-danger",
  inverse: "bg-white text-foreground hover:bg-white/85 focus-visible:outline-white",
  "inverse-outline":
    "border border-white/80 text-white hover:bg-white hover:text-foreground focus-visible:outline-white",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-12 px-6 text-[15px]",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md") {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium",
    "transition-[background-color,color,transform] duration-150 active:scale-[0.97]",
    "focus-visible:outline-2 focus-visible:outline-offset-2",
    "disabled:pointer-events-none disabled:opacity-40",
    variants[variant],
    sizes[size],
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={cn(buttonClass(variant, size), className)} {...props} />;
}

/** Round arrow button, like the ← → controls in the inspiration. */
export function RoundButton({
  className,
  tone = "dark",
  ...props
}: ComponentProps<"button"> & { tone?: "dark" | "light" }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95",
        "focus-visible:outline-2 focus-visible:outline-offset-2",
        tone === "dark"
          ? "bg-foreground text-white hover:bg-black/80 focus-visible:outline-foreground"
          : "bg-white text-foreground hover:bg-white/85 focus-visible:outline-white",
        className,
      )}
      {...props}
    />
  );
}

/* ------------------------------ fields ------------------------------ */

type Tone = "light" | "dark";

function fieldClass(tone: Tone) {
  return cn(
    "h-12 w-full rounded-2xl border px-4 text-[15px] transition-colors focus:outline-none",
    tone === "light"
      ? "border-line bg-surface text-foreground placeholder:text-muted focus:ring-2 focus:ring-foreground/15"
      : "border-white/70 bg-transparent text-white placeholder:text-night-muted focus:border-white focus:ring-2 focus:ring-white/20",
  );
}

export function Input({ className, tone = "light", ...props }: ComponentProps<"input"> & { tone?: Tone }) {
  return <input className={cn(fieldClass(tone), className)} {...props} />;
}

export function Textarea({ className, tone = "light", ...props }: ComponentProps<"textarea"> & { tone?: Tone }) {
  return (
    <textarea
      className={cn(fieldClass(tone).replace("h-12", "min-h-24"), "resize-y py-3 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Select({
  className,
  tone = "light",
  compact = false,
  ...props
}: ComponentProps<"select"> & { tone?: Tone; compact?: boolean }) {
  return (
    <select
      className={cn(
        compact
          ? fieldClass(tone)
              .replace("h-12", "h-9")
              .replace("w-full", "w-auto")
              .replace("rounded-2xl", "rounded-full")
              .replace("text-[15px]", "text-sm")
          : fieldClass(tone),
        "appearance-none bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-10",
        className,
      )}
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8' fill='none' stroke='${tone === "light" ? "%23121212" : "%23ffffff"}' stroke-width='1.5'%3E%3Cpath d='m1 1.5 5 5 5-5'/%3E%3C/svg%3E")`,
      }}
      {...props}
    />
  );
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("text-sm font-medium", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  tone = "light",
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor} className={tone === "dark" ? "text-white" : undefined}>
        {label}
      </Label>
      {children}
      {hint ? <p className={cn("text-sm", tone === "dark" ? "text-night-muted" : "text-muted")}>{hint}</p> : null}
    </div>
  );
}

/* ------------------------------ surfaces ------------------------------ */

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-[22px] border border-line bg-surface", className)} {...props} />;
}

/** Black block, the inspiration's dark sections. */
export function NightBlock({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-[28px] bg-night text-white", className)} {...props} />;
}

/** Outlined pill tag. */
export function Chip({
  className,
  tone = "light",
  ...props
}: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center rounded-full border px-3.5 text-sm whitespace-nowrap",
        tone === "light" ? "border-line text-foreground" : "border-white/70 text-white",
        className,
      )}
      {...props}
    />
  );
}

/** Section label in brackets: "(products)". */
export function Paren({ children, className, tone = "light" }: { children: ReactNode; className?: string; tone?: Tone }) {
  return (
    <p className={cn("label-paren", tone === "dark" && "!text-night-muted", className)}>
      ({children})
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-[22px] bg-black/[0.06]", className)} />;
}

export function Logo({ className }: { className?: string }) {
  return <span className={cn("display text-[1.6rem] leading-none", className)}>threadshot</span>;
}
