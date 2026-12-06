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

/** Resale condition grades, in the words Depop, Vinted, Poshmark and eBay use. */
export const PRODUCT_CONDITIONS = ["new-with-tags", "new-without-tags", "excellent", "good", "fair"] as const;
export type ProductCondition = (typeof PRODUCT_CONDITIONS)[number];

/** Whether a product can still be bought. Shared albums mark reserved and sold items. */
export const PRODUCT_STATUSES = ["available", "reserved", "sold"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** Currencies a price can be set in (ISO 4217). */
export const CURRENCIES = ["USD", "AUD", "NZD", "CAD", "GBP", "EUR", "SGD", "PHP", "JPY"] as const;
export type Currency = (typeof CURRENCIES)[number];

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
