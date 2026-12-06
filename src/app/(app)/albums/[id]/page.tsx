import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getAlbum, getAlbumProducts, getSellerProfile, listPickableProducts } from "@/lib/data/albums";
import { fileUrl } from "@/lib/image/dto";
import { Skeleton } from "@/components/ui";
import { AlbumEditor, type PickItem } from "./album-editor";

export const metadata: Metadata = { title: "Album" };

export default function AlbumPage({ params }: PageProps<"/albums/[id]">) {
  return (
    <Suspense fallback={<AlbumSkeleton />}>
      <AlbumDetail params={params} />
    </Suspense>
  );
}

async function AlbumDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const album = await getAlbum(user.id, id);
  if (!album) notFound();

  const [inAlbum, all, profile] = await Promise.all([
    getAlbumProducts(user.id, id),
    listPickableProducts(user.id),
    getSellerProfile(user.id),
  ]);
  const photoCounts = new Map(inAlbum.map((r) => [r.product.id, r.photos.length]));

  const products: PickItem[] = all.map(({ product: p, coverKey }) => ({
    id: p.id,
    name: p.name,
    size: p.size,
    priceCents: p.priceCents,
    currency: p.currency,
    status: p.status,
    thumbUrl: coverKey ? fileUrl(coverKey) : null,
    // Products outside the album: anything with a cutout has at least one finished photo.
    hasPhotos: photoCounts.has(p.id) ? photoCounts.get(p.id)! > 0 : Boolean(coverKey),
  }));

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <section className="rounded-[28px] bg-surface p-5 sm:p-10">
        <Link
          href="/albums"
          className="group inline-flex items-center gap-3 rounded-full text-[15px] focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-foreground text-white transition-transform group-hover:-translate-x-0.5 group-active:scale-95">
            ←
          </span>
          all albums
        </Link>
        <h1 className="display mt-10 max-w-[16ch] text-[clamp(3rem,7.5vw,7rem)]">{album.title}</h1>
      </section>

      <AlbumEditor
        album={{ id: album.id, title: album.title, description: album.description, siteUrl: album.siteUrl }}
        initialIds={inAlbum.map((r) => r.product.id)}
        products={products}
        hasContact={Boolean(profile?.messenger || profile?.instagram)}
        username={profile?.shopName ?? ""}
      />
    </div>
  );
}

function AlbumSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      <div className="rounded-[28px] bg-surface p-5 sm:p-10">
        <Skeleton className="h-10 w-40 rounded-full" />
        <Skeleton className="mt-10 h-24 w-3/4" />
      </div>
      <Skeleton className="h-96 rounded-[28px]" />
    </div>
  );
}
