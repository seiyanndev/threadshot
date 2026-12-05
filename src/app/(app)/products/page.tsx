import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { listProducts } from "@/lib/data/products";
import { fileUrl } from "@/lib/image/dto";
import { Card, Skeleton } from "@/components/ui";
import { CATEGORY_LABELS } from "./labels";
import { NewProductForm } from "./new-product-form";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <p className="mt-1 text-sm text-muted">
          Each product holds its raw photos and the clean cutouts made from them.
        </p>
        <div className="mt-6">
          <Suspense fallback={<ProductGridSkeleton />}>
            <ProductGrid />
          </Suspense>
        </div>
      </section>

      <aside className="lg:pt-1">
        <Card className="p-5">
          <h2 className="mb-4 font-semibold">New product</h2>
          <NewProductForm />
        </Card>
      </aside>
    </div>
  );
}

async function ProductGrid() {
  const user = await requireUser();
  const products = await listProducts(user.id);

  if (products.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-2 border-dashed p-8">
        <p className="font-medium">No products yet</p>
        <p className="max-w-md text-sm text-muted">
          Create your first product on the right, then drop in your hanging shots. Front, back and
          a close-up of the print or logo work best.
        </p>
      </Card>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {products.map((p) => (
        <li key={p.id}>
          <Link
            href={`/products/${p.id}`}
            className="group block overflow-hidden rounded-lg border border-line bg-surface transition-shadow hover:shadow-md"
          >
            <div className="checkerboard aspect-square">
              {p.thumbnailKey ? (
                // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file route
                <img
                  src={fileUrl(p.thumbnailKey)}
                  alt=""
                  className="size-full object-contain p-3 transition-transform group-hover:scale-[1.02]"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-sm text-muted">
                  No photos yet
                </div>
              )}
            </div>
            <div className="border-t border-line p-3">
              <p className="truncate font-medium">{p.name}</p>
              <p className="mt-0.5 text-xs text-muted">
                {CATEGORY_LABELS[p.category]}
                {p.color ? ` · ${p.color}` : ""} · {p.readyCount}/{p.imageCount} ready
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5]" />
      ))}
    </div>
  );
}
