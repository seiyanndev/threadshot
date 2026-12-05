import { NextResponse } from "next/server";
import { authorizeImage } from "@/lib/api-auth";
import { deleteImage, isAngle, updateImage } from "@/lib/data/products";
import { toImageDTO } from "@/lib/image/dto";
import { enqueueCutout, isQueued, queuePosition } from "@/lib/image/jobs";
import { deletePrefix, productPrefix } from "@/lib/storage";

/** Image status. While processing, also returns its place in the queue. */
export async function GET(request: Request, ctx: RouteContext<"/api/images/[id]">) {
  const { id } = await ctx.params;
  const auth = await authorizeImage(request, id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  // Left "processing" by a server restart: put it back in the queue.
  if (auth.image.status === "processing" && !isQueued(id)) enqueueCutout(auth.userId, id);

  return NextResponse.json({ ...toImageDTO(auth.image), queuePosition: queuePosition(id) });
}

/** Update an image. JSON body: { angle }. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/images/[id]">) {
  const { id } = await ctx.params;
  const auth = await authorizeImage(request, id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !isAngle(body.angle)) {
    return NextResponse.json({ error: "Expected { angle }" }, { status: 400 });
  }

  const row = await updateImage(auth.userId, id, { angle: body.angle });
  if (!row) return NextResponse.json({ error: "Image not found" }, { status: 404 });
  return NextResponse.json(toImageDTO(row));
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/images/[id]">) {
  const { id } = await ctx.params;
  const auth = await authorizeImage(request, id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const row = await deleteImage(auth.userId, id);
  if (!row) return NextResponse.json({ error: "Image not found" }, { status: 404 });

  await deletePrefix(`${productPrefix(auth.userId, row.productId)}/${row.id}`);
  return new NextResponse(null, { status: 204 });
}
