import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getProduct, listProductImages } from "@/lib/data/products";
import { toImageDTO } from "@/lib/image/dto";
import { Chip, Paren, Skeleton } from "@/components/ui";
import { CATEGORY_LABELS } from "../labels";
import { DeleteProductButton } from "./delete-product-button";
import { ProductImages } from "./product-images";

export const metadata: Metadata = { title: "Product" };

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const product = await getProduct(user.id, id);
  if (!product) notFound();
  const images = (await listProductImages(user.id, id)).map(toImageDTO);

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <section className="rounded-[28px] bg-surface p-5 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/products"
            className="group inline-flex items-center gap-3 rounded-full text-[15px] focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-foreground text-white transition-transform group-hover:-translate-x-0.5 group-active:scale-95">
              ←
            </span>
            all products
          </Link>
          <DeleteProductButton productId={product.id} />
        </div>

        <Paren className="mt-10">{CATEGORY_LABELS[product.category].toLowerCase()}</Paren>
        <h1 className="display mt-3 max-w-[16ch] text-[clamp(3rem,7.5vw,7rem)]">{product.name}</h1>
        {product.color ? (
          <div className="mt-6 flex flex-wrap gap-2">
            <Chip>{product.color.toLowerCase()}</Chip>
          </div>
        ) : null}
      </section>

      <ProductImages
        productId={product.id}
        productName={product.name}
        category={product.category}
        initialImages={images}
      />
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <div className="rounded-[28px] bg-surface p-5 sm:p-10">
        <Skeleton className="h-10 w-40 rounded-full" />
        <Skeleton className="mt-10 h-24 w-3/4" />
      </div>
      <Skeleton className="h-64 rounded-[28px]" />
    </div>
  );
}
