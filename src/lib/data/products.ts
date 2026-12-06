import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type {
  Currency,
  ImageAngle,
  ProductCategory,
  ProductCondition,
  ProductImage,
  ProductStatus,
} from "@/lib/db/schema";

/**
 * Data access for products and their images. Every function takes the
 * signed-in user's id and filters by it, so one seller can never read or
 * change another seller's data.
 */

const { product, productImage } = schema;

export type ProductSummary = {
  id: string;
  name: string;
  category: ProductCategory;
  color: string | null;
  size: string | null;
  priceCents: number | null;
  currency: Currency | null;
  createdAt: Date;
  imageCount: number;
  readyCount: number;
  thumbnailKey: string | null;
};

export async function listProducts(userId: string): Promise<ProductSummary[]> {
  const db = await getDb();
  const products = await db
    .select()
    .from(product)
    .where(eq(product.userId, userId))
    .orderBy(desc(product.createdAt));

  if (products.length === 0) return [];

  const images = await db
    .select({
      productId: productImage.productId,
      status: productImage.status,
      cutoutKey: productImage.cutoutKey,
      originalKey: productImage.originalKey,
      angle: productImage.angle,
    })
    .from(productImage)
    .where(
      and(
        eq(productImage.userId, userId),
        inArray(
          productImage.productId,
          products.map((p) => p.id),
        ),
      ),
    )
    .orderBy(asc(productImage.createdAt));

  return products.map((p) => {
    const own = images.filter((i) => i.productId === p.id);
    const thumb =
      own.find((i) => i.cutoutKey && i.angle === "front") ??
      own.find((i) => i.cutoutKey) ??
      own[0];
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      color: p.color,
      size: p.size,
      priceCents: p.priceCents,
      currency: p.currency,
      createdAt: p.createdAt,
      imageCount: own.length,
      readyCount: own.filter((i) => i.status === "ready").length,
      thumbnailKey: thumb ? (thumb.cutoutKey ?? thumb.originalKey) : null,
    };
  });
}

export async function getProduct(userId: string, productId: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(product)
    .where(and(eq(product.id, productId), eq(product.userId, userId)));
  return row ?? null;
}

export async function listProductImages(userId: string, productId: string) {
  const db = await getDb();
  return db
    .select()
    .from(productImage)
    .where(and(eq(productImage.productId, productId), eq(productImage.userId, userId)))
    .orderBy(asc(productImage.createdAt));
}

export async function createProduct(
  userId: string,
  input: { name: string; category: ProductCategory; color: string | null },
) {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.insert(product).values({ id, userId, ...input });
  return id;
}

/** Everything a seller can edit about a product. */
export type ProductInput = {
  name: string;
  category: ProductCategory;
  color: string | null;
  brand: string | null;
  size: string | null;
  condition: ProductCondition | null;
  priceCents: number | null;
  currency: Currency | null;
  measurements: string | null;
  notes: string | null;
  status: ProductStatus;
};

export async function updateProduct(userId: string, productId: string, input: ProductInput) {
  const db = await getDb();
  const [row] = await db
    .update(product)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(product.id, productId), eq(product.userId, userId)))
    .returning();
  return row ?? null;
}

export async function deleteProduct(userId: string, productId: string) {
  const db = await getDb();
  const deleted = await db
    .delete(product)
    .where(and(eq(product.id, productId), eq(product.userId, userId)))
    .returning({ id: product.id });
  return deleted.length > 0;
}

export async function getImage(userId: string, imageId: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(productImage)
    .where(and(eq(productImage.id, imageId), eq(productImage.userId, userId)));
  return row ?? null;
}

/**
 * Looks an image up by id alone, for the local automation token (the
 * Claude Code skill), which acts as the image's owner. Never call this
 * with an id from a browser request.
 */
export async function getImageForAutomation(imageId: string) {
  const db = await getDb();
  const [row] = await db.select().from(productImage).where(eq(productImage.id, imageId));
  return row ?? null;
}

export async function insertImage(values: typeof productImage.$inferInsert) {
  const db = await getDb();
  const [row] = await db.insert(productImage).values(values).returning();
  return row;
}

export async function updateImage(
  userId: string,
  imageId: string,
  values: Partial<
    Pick<
      ProductImage,
      "angle" | "status" | "matteKey" | "cutoutKey" | "cutoutWidth" | "cutoutHeight" | "error"
    >
  >,
) {
  const db = await getDb();
  const [row] = await db
    .update(productImage)
    .set({ ...values, updatedAt: sql`now()` })
    .where(and(eq(productImage.id, imageId), eq(productImage.userId, userId)))
    .returning();
  return row ?? null;
}

export async function deleteImage(userId: string, imageId: string) {
  const db = await getDb();
  const [row] = await db
    .delete(productImage)
    .where(and(eq(productImage.id, imageId), eq(productImage.userId, userId)))
    .returning();
  return row ?? null;
}

export function isAngle(value: unknown): value is ImageAngle {
  return typeof value === "string" && (schema.IMAGE_ANGLES as readonly string[]).includes(value);
}
