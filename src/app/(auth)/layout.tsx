import type React from "react";
import { Chip, Logo, NightBlock, Paren } from "@/components/ui";
import { HoodieOnHanger, JacketOnHanger } from "@/components/drawings";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid flex-1 gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-4 lg:p-5">
      <section className="flex flex-col rounded-[28px] bg-surface p-6 sm:p-10 lg:p-14">
        <Logo />
        <div className="my-auto w-full max-w-sm py-14">{children}</div>
        <p className="text-sm text-muted">Runs on your own computer. Your photos stay with you.</p>
      </section>

      <NightBlock className="flex flex-col gap-10 overflow-hidden p-6 sm:p-10 lg:p-14">
        <Paren tone="dark">what it does</Paren>
        <h2 className="display max-w-[11ch] text-[clamp(2.75rem,6vw,6rem)]">
          hanging shots in, clean cutouts out
        </h2>
        <div className="flex flex-wrap gap-2">
          {["hoodies", "sweaters", "windbreakers", "jackets"].map((t) => (
            <Chip key={t} tone="dark">
              {t}
            </Chip>
          ))}
        </div>
        <div className="mt-auto flex items-end justify-center gap-2 sm:justify-start">
          <HoodieOnHanger className="w-40 text-white sm:w-52 xl:w-72" fill="var(--night)" />
          <JacketOnHanger className="w-36 -translate-y-3 text-white sm:w-48 xl:w-64" fill="var(--night)" />
        </div>
      </NightBlock>
    </main>
  );
}
