import { NextResponse } from "next/server";
import { authorizeImage } from "@/lib/api-auth";
import { updateImage } from "@/lib/data/products";
import { toImageDTO } from "@/lib/image/dto";
import { enqueueCutout, queuePosition } from "@/lib/image/jobs";

/** (Re-)run background removal on an image's original photo. */
export async function POST(request: Request, ctx: RouteContext<"/api/images/[id]/process">) {
  const { id } = await ctx.params;
  const auth = await authorizeImage(request, id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const row = await updateImage(auth.userId, id, { status: "processing", error: null });
  if (!row) return NextResponse.json({ error: "Image not found" }, { status: 404 });
  enqueueCutout(auth.userId, id);

  return NextResponse.json({ ...toImageDTO(row), queuePosition: queuePosition(id) });
}
