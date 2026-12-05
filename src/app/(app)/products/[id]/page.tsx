import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getProduct, listProductImages } from "@/lib/data/products";
import { toImageDTO } from "@/lib/image/dto";
import { Skeleton } from "@/components/ui";
import { CATEGORY_LABELS } from "../labels";
import { DeleteProductButton } from "./delete-product-button";
import { ProductImages } from "./product-images";

export const metadata: Metadata = { title: "Product" };

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <div>
      <Link href="/products" className="text-sm text-muted hover:text-foreground">
        ← All products
      </Link>
      <Suspense fallback={<ProductSkeleton />}>
        <ProductDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const product = await getProduct(user.id, id);
  if (!product) notFound();
  const images = (await listProductImages(user.id, id)).map(toImageDTO);

  return (
    <>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {CATEGORY_LABELS[product.category]}
            {product.color ? ` · ${product.color}` : ""}
          </p>
        </div>
        <DeleteProductButton productId={product.id} />
      </div>
      <div className="mt-6">
        <ProductImages productId={product.id} productName={product.name} initialImages={images} />
      </div>
    </>
  );
}

function ProductSkeleton() {
  return (
    <div className="mt-3">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="mt-2 h-4 w-32" />
      <Skeleton className="mt-6 h-40 w-full" />
    </div>
  );
}
