import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getSellerProfile } from "@/lib/data/albums";
import { getProduct, listProductImages } from "@/lib/data/products";
import { toImageDTO } from "@/lib/image/dto";
import { Chip, Paren, Skeleton } from "@/components/ui";
import { formatPrice } from "@/lib/price";
import { CATEGORY_LABELS, CONDITION_LABELS } from "../labels";
import { DeleteProductButton } from "./delete-product-button";
import { ProductDetails } from "./product-details";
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
  const [images, profile] = await Promise.all([
    listProductImages(user.id, id).then((rows) => rows.map(toImageDTO)),
    getSellerProfile(user.id),
  ]);
  const facts = [
    product.brand,
    product.size ? `size ${product.size}` : null,
    product.condition ? CONDITION_LABELS[product.condition].split(",")[0] : null,
    product.color,
  ].filter((v): v is string => Boolean(v));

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
        {facts.length > 0 || product.priceCents !== null || product.status !== "available" ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {product.status !== "available" ? (
              <Chip>{product.status}</Chip>
            ) : null}
            {product.priceCents !== null && product.currency ? (
              <Chip className="border-foreground bg-foreground text-white">
                {formatPrice(product.priceCents, product.currency)}
              </Chip>
            ) : null}
            {facts.map((f) => (
              <Chip key={f}>{f.toLowerCase()}</Chip>
            ))}
          </div>
        ) : null}
      </section>

      <ProductImages
        productId={product.id}
        productName={product.name}
        username={profile?.shopName ?? ""}
        detailsVersion={product.updatedAt.getTime()}
        category={product.category}
        initialImages={images}
      />

      <ProductDetails
        product={{
          id: product.id,
          name: product.name,
          category: product.category,
          color: product.color,
          brand: product.brand,
          size: product.size,
          condition: product.condition,
          priceCents: product.priceCents,
          currency: product.currency,
          measurements: product.measurements,
          notes: product.notes,
          status: product.status,
        }}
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
