import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getFile, isValidKey, userPrefix } from "@/lib/storage";

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** Serves a stored file to its owner. Add ?download=1 to save it instead of viewing. */
export async function GET(request: Request, ctx: RouteContext<"/api/files/[...key]">) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Not signed in", { status: 401 });

  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  if (!isValidKey(key) || !key.startsWith(userPrefix(user.id))) {
    return new NextResponse("Not found", { status: 404 });
  }

  const data = await getFile(key);
  if (!data) return new NextResponse("Not found", { status: 404 });

  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  const headers = new Headers({
    "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
    // File names are versioned, so they never change once written.
    "Cache-Control": "private, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  });

  const download = new URL(request.url).searchParams.get("download");
  if (download) {
    const name = download === "1" ? (parts.at(-1) ?? "image") : download;
    headers.set("Content-Disposition", `attachment; filename="${name.replace(/[^\w.-]/g, "_")}"`);
  }

  return new NextResponse(new Uint8Array(data), { headers });
}
