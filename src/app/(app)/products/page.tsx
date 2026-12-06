import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { listProducts } from "@/lib/data/products";
import { fileUrl } from "@/lib/image/dto";
import { cn, NightBlock, Paren, Skeleton } from "@/components/ui";
import { HoodieOnHanger, ItemDrawing } from "@/components/drawings";
import { ZoomImage } from "@/components/zoom-image";
import { formatPrice } from "@/lib/price";
import { CATEGORY_LABELS } from "./labels";
import { NewProductForm } from "./new-product-form";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section className="min-h-[560px] rounded-[28px] bg-surface p-5 sm:p-10">
        <Paren>products</Paren>
        <h1 className="display mt-3 text-[clamp(3rem,7vw,6.5rem)]">your pieces</h1>
        <div className="mt-10">
          <Suspense fallback={<ProductGridSkeleton />}>
            <ProductGrid />
          </Suspense>
        </div>
      </section>

      <NightBlock className="p-6 sm:p-10 lg:sticky lg:top-4">
        <Paren tone="dark">new product</Paren>
        <h2 className="display mt-3 mb-8 text-5xl">add a new piece</h2>
        <NewProductForm />
      </NightBlock>
    </div>
  );
}

async function ProductGrid() {
  const user = await requireUser();
  const products = await listProducts(user.id);

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-10">
        <HoodieOnHanger className="w-40 shrink-0 text-foreground" />
        <div>
          <h2 className="display text-4xl">nothing here yet</h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed">
            Add your first piece with the form, then drop in its photos. A front, a back, the tag
            and any flaws work best.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
      {products.map((p) => (
        <li key={p.id}>
          <Link
            href={`/products/${p.id}`}
            className={cn(
              "group flex h-full flex-col rounded-[22px] border border-line bg-surface p-2 transition-colors duration-300",
              "hover:bg-foreground hover:text-white focus-visible:bg-foreground focus-visible:text-white",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:scale-[0.99]",
            )}
          >
            <div className="aspect-[4/5] overflow-hidden rounded-[16px] bg-soft">
              {p.thumbnailKey ? (
                <ZoomImage src={fileUrl(p.thumbnailKey)} alt="" className="p-4" />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-3 text-[15px] text-muted">
                  <ItemDrawing
                    category={p.category}
                    className="w-24 text-muted transition-transform duration-500 ease-out group-hover:scale-110"
                    fill="var(--soft)"
                  />
                  no photos yet
                </div>
              )}
            </div>
            <div className="flex flex-1 items-end justify-between gap-4 px-2 pt-4 pb-2">
              <div className="min-w-0">
                <p className="display pb-1 text-[1.75rem]">{p.name}</p>
                {p.priceCents !== null && p.currency ? (
                  <p className="mt-1 text-[15px] font-medium">{formatPrice(p.priceCents, p.currency)}</p>
                ) : null}
                <p className="mt-2 text-[15px] text-muted transition-colors group-hover:text-night-muted group-focus-visible:text-night-muted">
                  {CATEGORY_LABELS[p.category].toLowerCase()}
                  {p.color ? `, ${p.color.toLowerCase()}` : ""}
                  {p.size ? `, size ${p.size}` : ""}
                  <br />
                  {readyLabel(p.readyCount, p.imageCount)}
                </p>
              </div>
              <span
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-white transition-[background-color,color,transform] duration-300 group-hover:-rotate-45 group-hover:bg-white group-hover:text-foreground group-focus-visible:-rotate-45 group-focus-visible:bg-white group-focus-visible:text-foreground"
                aria-hidden
              >
                →
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function readyLabel(ready: number, total: number) {
  if (total === 0) return "no photos yet";
  if (ready === total) return `${total} cutout${total === 1 ? "" : "s"} ready`;
  return `${ready} of ${total} ready`;
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5]" />
      ))}
    </div>
  );
}
