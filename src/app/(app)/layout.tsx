import type React from "react";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { Logo, Skeleton } from "@/components/ui";
import { SignOutButton } from "./sign-out-button";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-8 px-4 sm:px-6">
          <Link href="/products">
            <Logo />
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link
              href="/products"
              className="rounded-md px-3 py-1.5 font-medium text-foreground hover:bg-black/5"
            >
              Products
            </Link>
          </nav>
          <div className="ml-auto">
            <Suspense fallback={<Skeleton className="h-5 w-40" />}>
              <UserMenu />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

async function UserMenu() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-muted sm:inline">{user.email}</span>
      <SignOutButton />
    </div>
  );
}
