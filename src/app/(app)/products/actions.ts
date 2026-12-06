"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import * as products from "@/lib/data/products";
import { writeProductManifest } from "@/lib/data/manifest";
import { CURRENCIES, PRODUCT_CATEGORIES, PRODUCT_CONDITIONS, PRODUCT_STATUSES } from "@/lib/constants";
import { parsePrice } from "@/lib/price";
import { deletePrefix, productPrefix } from "@/lib/storage";

const NewProduct = z.object({
  name: z.string().trim().min(1, "Give the product a name").max(120),
  category: z.enum(PRODUCT_CATEGORIES),
  color: z
    .string()
    .trim()
    .max(60)
    .transform((v) => v || null),
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const ProductDetails = NewProduct.extend({
  brand: optionalText(60),
  size: optionalText(40),
  condition: z
    .union([z.enum(PRODUCT_CONDITIONS), z.literal("")])
    .transform((v) => v || null),
  price: z
    .string()
    .transform((v) => parsePrice(v))
    .refine((v) => v === null || Number.isFinite(v), "Write the price as a number, like 45 or 45.50"),
  currency: z.enum(CURRENCIES),
  measurements: optionalText(300),
  notes: optionalText(1000),
  status: z.enum(PRODUCT_STATUSES),
});

export type CreateProductState = { error?: string } | undefined;

export async function createProductAction(
  _prev: CreateProductState,
  formData: FormData,
): Promise<CreateProductState> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const parsed = NewProduct.safeParse({
    name: formData.get("name") ?? "",
    category: formData.get("category") ?? "",
    color: formData.get("color") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again" };
  }

  const id = await products.createProduct(user.id, parsed.data);
  const created = await products.getProduct(user.id, id);
  if (created) await writeProductManifest(created);
  revalidatePath("/products");
  redirect(`/products/${id}`);
}

export async function deleteProductAction(productId: string) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const deleted = await products.deleteProduct(user.id, productId);
  if (deleted) await deletePrefix(productPrefix(user.id, productId));

  revalidatePath("/products");
  redirect("/products");
}

export type SaveDetailsState = { error?: string; savedAt?: number } | undefined;

export async function saveProductDetailsAction(
  productId: string,
  _prev: SaveDetailsState,
  formData: FormData,
): Promise<SaveDetailsState> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const field = (name: string) => String(formData.get(name) ?? "");
  const parsed = ProductDetails.safeParse({
    name: field("name"),
    category: field("category"),
    color: field("color"),
    brand: field("brand"),
    size: field("size"),
    condition: field("condition"),
    price: field("price"),
    currency: field("currency"),
    measurements: field("measurements"),
    notes: field("notes"),
    status: field("status") || "available",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the details and try again" };
  }

  const { price, currency, ...rest } = parsed.data;
  const updated = await products.updateProduct(user.id, productId, {
    ...rest,
    priceCents: price,
    // A currency means nothing without a price.
    currency: price === null ? null : currency,
  });
  if (!updated) return { error: "This product no longer exists" };

  await writeProductManifest(updated);
  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  return { savedAt: Date.now() };
}
