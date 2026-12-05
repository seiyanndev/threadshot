"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import * as products from "@/lib/data/products";
import { writeProductManifest } from "@/lib/data/manifest";
import { PRODUCT_CATEGORIES } from "@/lib/constants";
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
