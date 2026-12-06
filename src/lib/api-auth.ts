import "server-only";
import { timingSafeEqual } from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import { getImage, getImageForAutomation } from "@/lib/data/products";

/**
 * Who may act on an image:
 * - the signed-in owner (browser), or
 * - a local script holding THREADSHOT_LOCAL_TOKEN (the Claude Code
 *   cutout skill), sent as the `x-threadshot-token` header. It acts as
 *   the image's owner. Unset the variable to turn this off.
 */
export async function authorizeImage(request: Request, imageId: string) {
  if (hasLocalToken(request)) {
    const image = await getImageForAutomation(imageId);
    return image ? { userId: image.userId, image } : { error: "Image not found", status: 404 as const };
  }
  const user = await getSessionUser();
  if (!user) return { error: "Not signed in", status: 401 as const };
  const image = await getImage(user.id, imageId);
  return image ? { userId: user.id, image } : { error: "Image not found", status: 404 as const };
}

export function hasLocalToken(request: Request) {
  const expected = process.env.THREADSHOT_LOCAL_TOKEN;
  const given = request.headers.get("x-threadshot-token");
  if (!expected || expected.length < 24 || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
