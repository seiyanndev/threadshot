import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
// Relative path so drizzle-kit can resolve it without tsconfig aliases.
import type {
  Currency,
  ImageAngle,
  ImageStatus,
  ProductCategory,
  ProductCondition,
  ProductStatus,
} from "../constants";

export * from "../constants";

/* ------------------------------------------------------------------ */
/* Auth tables (shape required by Better Auth's core schema)           */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Threadshot tables                                                   */
/* ------------------------------------------------------------------ */


export const product = pgTable(
  "product",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").$type<ProductCategory>().notNull(),
    color: text("color"),
    // Item details for listings. All optional; a seller fills in what they know.
    brand: text("brand"),
    size: text("size"),
    condition: text("condition").$type<ProductCondition>(),
    // In the currency's minor unit ×100 (cents), whatever the currency, so 45.50 is 4550.
    priceCents: integer("price_cents"),
    currency: text("currency").$type<Currency>(),
    measurements: text("measurements"),
    notes: text("notes"),
    status: text("status").$type<ProductStatus>().notNull().default("available"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("product_user_id_idx").on(t.userId)],
);

export const productImage = pgTable(
  "product_image",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    // Denormalised owner so every file/image check is a single lookup.
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    angle: text("angle").$type<ImageAngle>().notNull().default("front"),
    status: text("status").$type<ImageStatus>().notNull().default("uploaded"),
    originalName: text("original_name"),
    originalKey: text("original_key").notNull(),
    originalWidth: integer("original_width").notNull(),
    originalHeight: integer("original_height").notNull(),
    // Full-size transparent PNG aligned with the original (what the touch-up brush edits).
    matteKey: text("matte_key"),
    // Cropped, centred, square transparent PNG (what mockups use).
    cutoutKey: text("cutout_key"),
    cutoutWidth: integer("cutout_width"),
    cutoutHeight: integer("cutout_height"),
    error: text("error"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("product_image_product_id_idx").on(t.productId),
    index("product_image_user_id_idx").on(t.userId),
  ],
);

/** A group of products shared together: a drop, a batch, a theme. */
export const album = pgTable(
  "album",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    // Where the album's website is published (e.g. https://my-drop.pages.dev), for link previews.
    siteUrl: text("site_url"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("album_user_id_idx").on(t.userId)],
);

/** A product's place in an album. A product can be in several albums. */
export const albumItem = pgTable(
  "album_item",
  {
    albumId: text("album_id")
      .notNull()
      .references(() => album.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.albumId, t.productId] }), index("album_item_product_id_idx").on(t.productId)],
);

/** How buyers reach the seller, printed on shared albums. One per user. */
export const sellerProfile = pgTable("seller_profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  shopName: text("shop_name"),
  // Facebook username or page name, for an m.me link.
  messenger: text("messenger"),
  // Instagram username, for an ig.me link.
  instagram: text("instagram"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Product = typeof product.$inferSelect;
export type Album = typeof album.$inferSelect;
export type SellerProfile = typeof sellerProfile.$inferSelect;
export type ProductImage = typeof productImage.$inferSelect;
