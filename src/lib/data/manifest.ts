import "server-only";
import type { Product } from "@/lib/db/schema";
import { productPrefix, putFile } from "@/lib/storage";

/**
 * Writes product.json next to a product's photos, so tools outside the app
 * (like the Claude Code `threadshot-listing` skill) can find products by
 * name without opening the database.
 */
export async function writeProductManifest(product: Product) {
  const manifest = {
    id: product.id,
    name: product.name,
    category: product.category,
    color: product.color,
    createdAt: product.createdAt,
  };
  await putFile(
    `${productPrefix(product.userId, product.id)}/product.json`,
    Buffer.from(JSON.stringify(manifest, null, 2)),
  );
}
