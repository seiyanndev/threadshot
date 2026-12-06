// Shared by server and browser code (no database imports here).

/**
 * Any thrift item. Grouped for the picker in products/labels.ts; the
 * values are stored as text, so new ones need no migration. Keep old
 * values (hoodie, zip-hoodie, crewneck...) so existing products stay valid.
 */
export const PRODUCT_CATEGORIES = [
  // tops
  "t-shirt",
  "shirt",
  "polo",
  "jersey",
  "hoodie",
  "zip-hoodie",
  "sweater",
  "crewneck",
  "cardigan",
  // outerwear
  "jacket",
  "windbreaker",
  "coat",
  "vest",
  // bottoms
  "jeans",
  "pants",
  "shorts",
  "skirt",
  // one-pieces
  "dress",
  // shoes
  "sneakers",
  "shoes",
  "boots",
  // bags
  "bag",
  "backpack",
  // accessories
  "hat",
  "accessory",
  "other",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** Shot types. "tag" (brand, size, care label) and "flaw" matter for resale listings. */
export const IMAGE_ANGLES = ["front", "back", "side", "top", "sole", "detail", "tag", "flaw"] as const;
export type ImageAngle = (typeof IMAGE_ANGLES)[number];

/**
 * uploaded    original stored, background not removed yet
 * processing  queued for, or running, background removal on the server
 * ready       cutout (transparent, cropped and centred) stored
 * failed      background removal or processing failed; can be retried
 */
export const IMAGE_STATUSES = ["uploaded", "processing", "ready", "failed"] as const;
export type ImageStatus = (typeof IMAGE_STATUSES)[number];
