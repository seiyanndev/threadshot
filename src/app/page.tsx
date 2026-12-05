import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Logo } from "@/components/ui";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center">
      <Logo className="text-lg opacity-60" />
      <Suspense>
        <RedirectByAuth />
      </Suspense>
    </main>
  );
}

async function RedirectByAuth(): Promise<null> {
  const user = await getSessionUser();
  redirect(user ? "/products" : "/sign-in");
}
