import type { ImageAngle, ImageStatus, ProductImage } from "@/lib/db/schema";

/** What the browser gets for one product image. Safe to send to Client Components. */
export type ImageDTO = {
  id: string;
  productId: string;
  angle: ImageAngle;
  status: ImageStatus;
  originalName: string | null;
  originalUrl: string;
  originalWidth: number;
  originalHeight: number;
  cutoutUrl: string | null;
  matteUrl: string | null;
  error: string | null;
};

export function fileUrl(key: string) {
  return `/api/files/${key}`;
}

export function toImageDTO(row: ProductImage): ImageDTO {
  return {
    id: row.id,
    productId: row.productId,
    angle: row.angle,
    status: row.status,
    originalName: row.originalName,
    originalUrl: fileUrl(row.originalKey),
    originalWidth: row.originalWidth,
    originalHeight: row.originalHeight,
    cutoutUrl: row.cutoutKey ? fileUrl(row.cutoutKey) : null,
    matteUrl: row.matteKey ? fileUrl(row.matteKey) : null,
    error: row.error,
  };
}
