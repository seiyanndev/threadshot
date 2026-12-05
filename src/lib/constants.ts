// Shared by server and browser code (no database imports here).

export const PRODUCT_CATEGORIES = [
  "hoodie",
  "zip-hoodie",
  "sweater",
  "crewneck",
  "windbreaker",
  "jacket",
  "other",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const IMAGE_ANGLES = ["front", "back", "side", "detail"] as const;
export type ImageAngle = (typeof IMAGE_ANGLES)[number];

/**
 * uploaded    original stored, background not removed yet
 * processing  queued for, or running, background removal on the server
 * ready       cutout (transparent, cropped and centred) stored
 * failed      background removal or processing failed; can be retried
 */
export const IMAGE_STATUSES = ["uploaded", "processing", "ready", "failed"] as const;
export type ImageStatus = (typeof IMAGE_STATUSES)[number];
