import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getSellerProfile, listAlbums } from "@/lib/data/albums";
import { fileUrl } from "@/lib/image/dto";
import { cn, NightBlock, Paren, Skeleton } from "@/components/ui";
import { NewAlbumForm, ShopProfileForm } from "./forms";

export const metadata: Metadata = { title: "Albums" };

export default function AlbumsPage() {
  return (
    <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section className="min-h-[560px] rounded-[28px] bg-surface p-5 sm:p-10">
        <Paren>albums</Paren>
        <h1 className="display mt-3 text-[clamp(3rem,7vw,6.5rem)]">your drops</h1>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed">
          Group pieces into an album, then share it: download the photos for a Facebook album, or a
          small website you can put online for free and post as a link.
        </p>
        <div className="mt-10">
          <Suspense fallback={<AlbumGridSkeleton />}>
            <AlbumGrid />
          </Suspense>
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:gap-4 lg:sticky lg:top-4">
        <NightBlock className="p-6 sm:p-10">
          <Paren tone="dark">new album</Paren>
          <h2 className="display mt-3 mb-8 text-5xl">start a drop</h2>
          <NewAlbumForm />
        </NightBlock>
        <section className="rounded-[28px] bg-surface p-6 sm:p-10">
          <Paren>your shop</Paren>
          <h2 className="display mt-3 text-4xl">how buyers reach you</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted">
            Shown on every album website, with a message button.
          </p>
          <div className="mt-6">
            <Suspense fallback={<Skeleton className="h-64" />}>
              <ShopProfile />
            </Suspense>
          </div>
        </section>
      </div>
    </div>
  );
}

async function ShopProfile() {
  const user = await requireUser();
  const profile = await getSellerProfile(user.id);
  return (
    <ShopProfileForm
      profile={{
        shopName: profile?.shopName ?? null,
        messenger: profile?.messenger ?? null,
        instagram: profile?.instagram ?? null,
      }}
    />
  );
}

async function AlbumGrid() {
  const user = await requireUser();
  const list = await listAlbums(user.id);

  if (list.length === 0) {
    return (
      <div>
        <h2 className="display text-4xl">no albums yet</h2>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed">
          Start one with the form, then pick the pieces that go in it.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
      {list.map((a) => (
        <li key={a.id}>
          <Link
            href={`/albums/${a.id}`}
            className={cn(
              "group flex h-full flex-col rounded-[22px] border border-line bg-surface p-2 transition-colors duration-300",
              "hover:bg-foreground hover:text-white focus-visible:bg-foreground focus-visible:text-white",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:scale-[0.99]",
            )}
          >
            <div className="grid aspect-[4/5] grid-cols-2 grid-rows-2 gap-1 overflow-hidden rounded-[16px] bg-soft p-1">
              {a.coverKeys.length > 0 ? (
                a.coverKeys.map((key) => (
                  // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file route
                  <img
                    key={key}
                    src={fileUrl(key)}
                    alt=""
                    className={cn(
                      "size-full rounded-[12px] bg-surface object-contain p-2",
                      a.coverKeys.length === 1 && "col-span-2 row-span-2",
                      a.coverKeys.length === 2 && "row-span-2",
                      a.coverKeys.length === 3 && key === a.coverKeys[0] && "row-span-2",
                    )}
                  />
                ))
              ) : (
                <div className="col-span-2 row-span-2 flex items-center justify-center text-[15px] text-muted">
                  empty
                </div>
              )}
            </div>
            <div className="flex flex-1 items-end justify-between gap-4 px-2 pt-4 pb-2">
              <div className="min-w-0">
                <p className="display pb-1 text-[1.75rem]">{a.title}</p>
                <p className="mt-2 text-[15px] text-muted transition-colors group-hover:text-night-muted group-focus-visible:text-night-muted">
                  {a.itemCount === 0 ? "no pieces yet" : `${a.itemCount} piece${a.itemCount === 1 ? "" : "s"}`}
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

function AlbumGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5]" />
      ))}
    </div>
  );
}
