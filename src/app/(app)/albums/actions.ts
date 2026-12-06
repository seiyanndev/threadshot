"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { PRODUCT_STATUSES } from "@/lib/constants";
import * as albums from "@/lib/data/albums";
import { cleanWatermark, WATERMARK_MAX } from "@/lib/image/export-options";

async function userOrSignIn() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  return user;
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

/** A handle typed as "@name", "name" or a profile link → "name"; anything else is refused. */
const handle = (hosts: string[]) =>
  z
    .string()
    .trim()
    .transform((v) => {
      let s = v.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
      for (const host of hosts) if (s.toLowerCase().startsWith(host)) s = s.slice(host.length);
      return s.replace(/^@/, "").replace(/[/?#].*$/, "");
    })
    .refine((v) => v === "" || /^[A-Za-z0-9._-]{1,60}$/.test(v), "Use just the username, like seiyannn")
    .transform((v) => v || null);

export type FormState = { error?: string; savedAt?: number } | undefined;

export async function createAlbumAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await userOrSignIn();
  const title = z.string().trim().min(1, "Give the album a title").max(80).safeParse(formData.get("title") ?? "");
  if (!title.success) return { error: title.error.issues[0]?.message };
  const id = await albums.createAlbum(user.id, title.data);
  revalidatePath("/albums");
  redirect(`/albums/${id}`);
}

const AlbumDetails = z.object({
  title: z.string().trim().min(1, "Give the album a title").max(80),
  description: optionalText(600),
});

const SiteAddress = z.object({
  siteUrl: z
    .string()
    .trim()
    .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
    .refine((v) => {
      if (!v) return true;
      try {
        const url = new URL(v);
        return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
      } catch {
        return false;
      }
    }, "Write the site address like my-drop.pages.dev")
    .transform((v) => (v ? v.replace(/\/+$/, "") : null)),
});

export async function saveAlbumAction(albumId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await userOrSignIn();
  const parsed = AlbumDetails.safeParse({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details and try again" };
  const updated = await albums.updateAlbum(user.id, albumId, parsed.data);
  if (!updated) return { error: "This album no longer exists" };
  revalidatePath("/albums");
  revalidatePath(`/albums/${albumId}`);
  return { savedAt: Date.now() };
}

/** Where the album website will live; set before downloading it so link previews work. */
export async function saveAlbumSiteAction(albumId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await userOrSignIn();
  const parsed = SiteAddress.safeParse({ siteUrl: String(formData.get("siteUrl") ?? "") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the address and try again" };
  const updated = await albums.updateAlbum(user.id, albumId, parsed.data);
  if (!updated) return { error: "This album no longer exists" };
  revalidatePath(`/albums/${albumId}`);
  return { savedAt: Date.now() };
}

export async function setAlbumItemsAction(albumId: string, productIds: string[]) {
  const user = await userOrSignIn();
  const ids = z.array(z.string().max(64)).max(500).parse(productIds);
  const ok = await albums.setAlbumItems(user.id, albumId, ids);
  revalidatePath("/albums");
  return ok;
}

export async function deleteAlbumAction(albumId: string) {
  const user = await userOrSignIn();
  await albums.deleteAlbum(user.id, albumId);
  revalidatePath("/albums");
  redirect("/albums");
}

export async function setProductStatusAction(productId: string, status: string) {
  const user = await userOrSignIn();
  const parsed = z.enum(PRODUCT_STATUSES).parse(status);
  const ok = await albums.setProductStatus(user.id, productId, parsed);
  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  return ok;
}

const Profile = z.object({
  shopName: optionalText(WATERMARK_MAX),
  messenger: handle(["m.me/", "facebook.com/", "fb.com/", "messenger.com/t/"]),
  instagram: handle(["instagram.com/", "ig.me/m/"]),
});

/** The username printed on listing photos and album websites, saved to the account. */
export async function saveUsernameAction(value: string) {
  const user = await userOrSignIn();
  const username = cleanWatermark(value) || null;
  await albums.setShopName(user.id, username);
  revalidatePath("/products", "layout");
  revalidatePath("/albums", "layout");
  return username;
}

export async function saveProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await userOrSignIn();
  const parsed = Profile.safeParse({
    shopName: String(formData.get("shopName") ?? ""),
    messenger: String(formData.get("messenger") ?? ""),
    instagram: String(formData.get("instagram") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details and try again" };
  await albums.saveSellerProfile(user.id, parsed.data);
  revalidatePath("/albums");
  return { savedAt: Date.now() };
}
