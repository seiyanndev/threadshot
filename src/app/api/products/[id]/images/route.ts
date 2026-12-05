import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getProduct, insertImage, isAngle } from "@/lib/data/products";
import { writeProductManifest } from "@/lib/data/manifest";
import { toImageDTO } from "@/lib/image/dto";
import { enqueueCutout } from "@/lib/image/jobs";
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, normaliseOriginal } from "@/lib/image/process";
import { productPrefix, putFile } from "@/lib/storage";

/** Upload one raw photo for a product and queue background removal. multipart/form-data: file, angle. */
export async function POST(request: Request, ctx: RouteContext<"/api/products/[id]/images">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id: productId } = await ctx.params;
  const product = await getProduct(user.id, productId);
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const angle = form?.get("angle");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: "Use JPG, PNG or WebP. (iPhone: set Camera → Formats → Most Compatible.)" },
      { status: 415 },
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Photo is larger than 25 MB" }, { status: 413 });
  }

  let normalised;
  try {
    normalised = await normaliseOriginal(Buffer.from(await file.arrayBuffer()));
  } catch {
    return NextResponse.json({ error: "Could not read this image file" }, { status: 422 });
  }

  const imageId = crypto.randomUUID();
  const originalKey = `${productPrefix(user.id, productId)}/${imageId}/original.jpg`;
  await putFile(originalKey, normalised.data);

  const row = await insertImage({
    id: imageId,
    productId,
    userId: user.id,
    angle: isAngle(angle) ? angle : "front",
    status: "processing",
    originalName: file.name.slice(0, 200),
    originalKey,
    originalWidth: normalised.width,
    originalHeight: normalised.height,
  });

  // Keeps product.json present for products created before it existed.
  await writeProductManifest(product);

  // Background removal runs on the server; the browser polls for the result.
  enqueueCutout(user.id, imageId);

  return NextResponse.json(toImageDTO(row), { status: 201 });
}
