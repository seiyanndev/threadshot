import "server-only";
import type { Product } from "@/lib/db/schema";
import { priceInput } from "@/lib/price";
import { productPrefix, putFile } from "@/lib/storage";

/**
 * Writes product.json next to a product's photos, so tools outside the app
 * (like the Claude Code `threadshot-listing` skill) can find products by
 * name, and read the seller's item details, without opening the database.
 * Details the seller hasn't filled in are null.
 */
export async function writeProductManifest(product: Product) {
  const manifest = {
    id: product.id,
    name: product.name,
    category: product.category,
    color: product.color,
    brand: product.brand,
    size: product.size,
    condition: product.condition,
    price: product.priceCents === null ? null : priceInput(product.priceCents),
    currency: product.currency,
    measurements: product.measurements,
    notes: product.notes,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
  await putFile(
    `${productPrefix(product.userId, product.id)}/product.json`,
    Buffer.from(JSON.stringify(manifest, null, 2)),
  );
}
