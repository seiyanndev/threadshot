import type React from "react";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { Logo, NightBlock, Skeleton } from "@/components/ui";
import { Sparkle } from "@/components/drawings";
import { SignOutButton } from "./sign-out-button";
import { BackupNote } from "./backup-note";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-3 sm:px-4 lg:px-5">
      <header className="flex h-16 items-center gap-6 px-3 sm:h-20 sm:px-4">
        <Link href="/products" className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4">
          <Logo />
        </Link>
        <nav className="hidden text-[15px] sm:block">
          <Link href="/products" className="rounded-full px-3 py-2 hover:bg-black/5">
            products
          </Link>
          <Link href="/albums" className="rounded-full px-3 py-2 hover:bg-black/5">
            albums
          </Link>
        </nav>
        <div className="ml-auto">
          <Suspense fallback={<Skeleton className="h-9 w-48 rounded-full" />}>
            <UserMenu />
          </Suspense>
        </div>
      </header>

      <main className="flex-1 pb-3 sm:pb-4">{children}</main>

      <NightBlock className="mb-3 flex flex-col gap-6 px-6 py-10 sm:mb-4 sm:flex-row sm:items-end sm:justify-between sm:px-10">
        <div>
          <Sparkle className="mb-6 size-10 text-white" />
          <p className="display text-[clamp(3.5rem,11vw,9.5rem)]">threadshot</p>
        </div>
        <p className="text-[15px] text-night-muted sm:text-right">
          (thrift finds in, clean cutouts out)
          <br />
          (runs on your own computer)
          <br />
          <Suspense fallback={null}>
            <BackupNote />
          </Suspense>
        </p>
      </NightBlock>
    </div>
  );
}

async function UserMenu() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-[15px] text-muted md:inline">{user.email}</span>
      <SignOutButton />
    </div>
  );
}
