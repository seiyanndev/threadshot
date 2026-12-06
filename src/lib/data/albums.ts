import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { IMAGE_ANGLES, type ProductStatus } from "@/lib/db/schema";

/**
 * Albums: products grouped to be shared together. Like products, every
 * function takes the signed-in user's id and filters by it.
 */

const { album, albumItem, product, productImage, sellerProfile } = schema;

export type AlbumSummary = {
  id: string;
  title: string;
  description: string | null;
  updatedAt: Date;
  itemCount: number;
  /** Up to four cutouts, for the album's thumbnail. */
  coverKeys: string[];
};

export async function listAlbums(userId: string): Promise<AlbumSummary[]> {
  const db = await getDb();
  const albums = await db.select().from(album).where(eq(album.userId, userId)).orderBy(desc(album.updatedAt));
  if (albums.length === 0) return [];

  const items = await db
    .select({ albumId: albumItem.albumId, productId: albumItem.productId, position: albumItem.position })
    .from(albumItem)
    .where(
      inArray(
        albumItem.albumId,
        albums.map((a) => a.id),
      ),
    )
    .orderBy(asc(albumItem.position));
  const covers = await coverKeys(userId, [...new Set(items.map((i) => i.productId))]);

  return albums.map((a) => {
    const own = items.filter((i) => i.albumId === a.id);
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      updatedAt: a.updatedAt,
      itemCount: own.length,
      coverKeys: own
        .map((i) => covers.get(i.productId))
        .filter((k): k is string => Boolean(k))
        .slice(0, 4),
    };
  });
}

export async function createAlbum(userId: string, title: string) {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.insert(album).values({ id, userId, title });
  return id;
}

export async function getAlbum(userId: string, albumId: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(album)
    .where(and(eq(album.id, albumId), eq(album.userId, userId)));
  return row ?? null;
}

export async function updateAlbum(
  userId: string,
  albumId: string,
  input: Partial<{ title: string; description: string | null; siteUrl: string | null }>,
) {
  const db = await getDb();
  const [row] = await db
    .update(album)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(album.id, albumId), eq(album.userId, userId)))
    .returning();
  return row ?? null;
}

export async function deleteAlbum(userId: string, albumId: string) {
  const db = await getDb();
  const deleted = await db
    .delete(album)
    .where(and(eq(album.id, albumId), eq(album.userId, userId)))
    .returning({ id: album.id });
  return deleted.length > 0;
}

/** Replaces an album's products with `productIds`, in that order. Ids that aren't the user's are ignored. */
export async function setAlbumItems(userId: string, albumId: string, productIds: string[]) {
  const db = await getDb();
  const owned = await getAlbum(userId, albumId);
  if (!owned) return false;
  const unique = [...new Set(productIds)];
  const mine = unique.length
    ? new Set(
        (
          await db
            .select({ id: product.id })
            .from(product)
            .where(and(eq(product.userId, userId), inArray(product.id, unique)))
        ).map((p) => p.id),
      )
    : new Set<string>();
  const ids = unique.filter((id) => mine.has(id));

  await db.transaction(async (tx) => {
    await tx.delete(albumItem).where(eq(albumItem.albumId, albumId));
    if (ids.length) {
      await tx.insert(albumItem).values(ids.map((productId, position) => ({ albumId, productId, position })));
    }
    await tx.update(album).set({ updatedAt: new Date() }).where(eq(album.id, albumId));
  });
  return true;
}

/** An album's products in order, each with its finished photos in angle order (front, back, side…). */
export async function getAlbumProducts(userId: string, albumId: string) {
  const db = await getDb();
  const rows = await db
    .select({ product, position: albumItem.position })
    .from(albumItem)
    .innerJoin(product, eq(product.id, albumItem.productId))
    .where(and(eq(albumItem.albumId, albumId), eq(product.userId, userId)))
    .orderBy(asc(albumItem.position));
  if (rows.length === 0) return [];

  const images = await db
    .select()
    .from(productImage)
    .where(
      and(
        eq(productImage.userId, userId),
        eq(productImage.status, "ready"),
        inArray(
          productImage.productId,
          rows.map((r) => r.product.id),
        ),
      ),
    )
    .orderBy(asc(productImage.createdAt));

  return rows.map(({ product: p }) => ({
    product: p,
    photos: images
      .filter((i) => i.productId === p.id && i.cutoutKey)
      .sort((a, b) => IMAGE_ANGLES.indexOf(a.angle) - IMAGE_ANGLES.indexOf(b.angle)),
  }));
}

/** Each product's best cutout for a thumbnail: the front if there is one. */
async function coverKeys(userId: string, productIds: string[]) {
  const map = new Map<string, string>();
  if (productIds.length === 0) return map;
  const db = await getDb();
  const images = await db
    .select({ productId: productImage.productId, angle: productImage.angle, cutoutKey: productImage.cutoutKey })
    .from(productImage)
    .where(and(eq(productImage.userId, userId), inArray(productImage.productId, productIds)))
    .orderBy(asc(productImage.createdAt));
  for (const id of productIds) {
    const own = images.filter((i) => i.productId === id && i.cutoutKey);
    const best = own.find((i) => i.angle === "front") ?? own[0];
    if (best?.cutoutKey) map.set(id, best.cutoutKey);
  }
  return map;
}

/** Every product of the user, newest first, with a thumbnail, for picking what goes in an album. */
export async function listPickableProducts(userId: string) {
  const db = await getDb();
  const rows = await db
    .select()
    .from(product)
    .where(eq(product.userId, userId))
    .orderBy(desc(product.createdAt));
  const covers = await coverKeys(
    userId,
    rows.map((r) => r.id),
  );
  return rows.map((p) => ({ product: p, coverKey: covers.get(p.id) ?? null }));
}

export async function setProductStatus(userId: string, productId: string, status: ProductStatus) {
  const db = await getDb();
  const [row] = await db
    .update(product)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(product.id, productId), eq(product.userId, userId)))
    .returning({ id: product.id });
  return Boolean(row);
}

export async function getSellerProfile(userId: string) {
  const db = await getDb();
  const [row] = await db.select().from(sellerProfile).where(eq(sellerProfile.userId, userId));
  return row ?? null;
}

/** Sets only the username (shop name), keeping the rest of the profile. */
export async function setShopName(userId: string, shopName: string | null) {
  const db = await getDb();
  await db
    .insert(sellerProfile)
    .values({ userId, shopName })
    .onConflictDoUpdate({ target: sellerProfile.userId, set: { shopName, updatedAt: new Date() } });
}

export async function saveSellerProfile(
  userId: string,
  input: { shopName: string | null; messenger: string | null; instagram: string | null },
) {
  const db = await getDb();
  await db
    .insert(sellerProfile)
    .values({ userId, ...input })
    .onConflictDoUpdate({ target: sellerProfile.userId, set: { ...input, updatedAt: new Date() } });
}
