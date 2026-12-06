// Listing-photo export settings. Shared by server and browser code.

export type ExportShape = "square" | "portrait";
export type ExportShadow = "none" | "soft";
/** card: the photo on a rounded panel inside a white card, like the app. plain: edge to edge. */
export type ExportFrame = "card" | "plain";

export type ExportOptions = {
  frame: ExportFrame;
  /** Background colour (the panel's, in a card), 6 hex digits without "#". */
  background: string;
  shadow: ExportShadow;
  /** square 1:1 (Depop, eBay, Poshmark, shops) or portrait 4:5 (Vinted, Instagram). */
  shape: ExportShape;
  /** Output width in px; the height follows the shape. */
  width: number;
  /** The seller's username, printed bottom-left opposite the threadshot wordmark. Empty: none. */
  watermark: string;
  /** Print the product's measurements bottom-left. */
  caption: boolean;
};

export const WATERMARK_MAX = 40;

export const EXPORT_BACKGROUNDS: Array<{ hex: string; label: string }> = [
  { hex: "ffffff", label: "white" },
  { hex: "f1f1ef", label: "light grey" },
  { hex: "f4eee4", label: "warm" },
  { hex: "121212", label: "black" },
];

export const EXPORT_WIDTHS = [1080, 1600, 2048] as const;

export const DEFAULT_EXPORT: ExportOptions = {
  frame: "card",
  background: "ffffff",
  shadow: "soft",
  shape: "square",
  width: 1600,
  watermark: "",
  caption: true,
};

/** Smallest and largest width the export route will render (previews are small). */
const MIN_WIDTH = 320;
const MAX_WIDTH = 2048;

export function exportHeight(o: Pick<ExportOptions, "shape" | "width">) {
  return o.shape === "portrait" ? Math.round((o.width * 5) / 4) : o.width;
}

export function isHex(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{6}$/i.test(value);
}

/** Trims and shortens a watermark, dropping control characters. */
export function cleanWatermark(value: unknown) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, WATERMARK_MAX)
    : "";
}

/** Reads options from a URL's query, falling back to the defaults for anything missing or invalid. */
export function parseExportOptions(params: URLSearchParams): ExportOptions {
  const bg = params.get("bg")?.toLowerCase();
  const width = Number(params.get("w"));
  return {
    frame: params.get("frame") === "plain" ? "plain" : "card",
    watermark: cleanWatermark(params.get("mark")),
    caption: params.get("caption") !== "0",
    background: isHex(bg) ? bg : DEFAULT_EXPORT.background,
    shadow: params.get("shadow") === "none" ? "none" : "soft",
    shape: params.get("shape") === "portrait" ? "portrait" : "square",
    width:
      Number.isInteger(width) && width >= MIN_WIDTH && width <= MAX_WIDTH
        ? width
        : DEFAULT_EXPORT.width,
  };
}

export function exportQuery(o: ExportOptions, overrides: { width?: number } = {}) {
  return new URLSearchParams({
    frame: o.frame,
    bg: o.background,
    shadow: o.shadow,
    shape: o.shape,
    w: String(overrides.width ?? o.width),
    caption: o.caption ? "1" : "0",
    ...(o.watermark ? { mark: o.watermark } : {}),
  }).toString();
}

/** Reads saved options (e.g. from localStorage), keeping only valid values. */
export function sanitiseExportOptions(value: unknown): ExportOptions {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    frame: v.frame === "plain" ? "plain" : "card",
    watermark: cleanWatermark(v.watermark),
    caption: v.caption !== false,
    background: isHex(v.background) ? v.background.toLowerCase() : DEFAULT_EXPORT.background,
    shadow: v.shadow === "none" ? "none" : "soft",
    shape: v.shape === "portrait" ? "portrait" : "square",
    width: (EXPORT_WIDTHS as readonly number[]).includes(v.width as number)
      ? (v.width as number)
      : DEFAULT_EXPORT.width,
  };
}

/** Lower-case, dash-separated text for file names ("Levi's 501" → "levi-s-501"). */
export function fileSlug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "product";
}
