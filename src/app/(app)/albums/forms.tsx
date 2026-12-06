"use client";

import { startTransition, useActionState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { createAlbumAction, saveProfileAction } from "./actions";

/** Sits on a black block, so every control uses the dark tone. */
export function NewAlbumForm() {
  const [state, formAction, pending] = useActionState(createAlbumAction, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-5">
      <Field label="Album title" htmlFor="album-title" tone="dark">
        <Input id="album-title" name="title" tone="dark" required maxLength={80} placeholder="December drop" />
      </Field>
      {state?.error ? (
        <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-[15px] text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="inverse" disabled={pending} className="w-full">
        {pending ? "creating…" : "create and pick pieces"}
      </Button>
    </form>
  );
}

export function ShopProfileForm({
  profile,
}: {
  profile: { shopName: string | null; messenger: string | null; instagram: string | null };
}) {
  const [state, formAction, pending] = useActionState(saveProfileAction, undefined);
  return (
    <form
      // Submitted by hand rather than through the form's action, so React doesn't reset the fields.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="flex flex-col gap-5"
    >
      <Field label="Username" htmlFor="shop-name" hint="Printed on your listing photos and shown on album websites.">
        <Input id="shop-name" name="shopName" maxLength={40} defaultValue={profile.shopName ?? ""} placeholder="@yourshop" />
      </Field>
      <Field label="Facebook / Messenger username" htmlFor="shop-messenger" hint="Buyers tap it to message you on Messenger.">
        <Input
          id="shop-messenger"
          name="messenger"
          maxLength={120}
          spellCheck={false}
          defaultValue={profile.messenger ?? ""}
          placeholder="your.username"
        />
      </Field>
      <Field label="Instagram username" htmlFor="shop-instagram">
        <Input
          id="shop-instagram"
          name="instagram"
          maxLength={120}
          spellCheck={false}
          defaultValue={profile.instagram ?? ""}
          placeholder="yourshop"
        />
      </Field>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "saving…" : "save"}
        </Button>
        {state?.error ? (
          <p role="alert" className="text-[15px] text-danger">
            {state.error}
          </p>
        ) : state?.savedAt ? (
          <p role="status" className="text-[15px] text-muted">
            saved
          </p>
        ) : null}
      </div>
    </form>
  );
}
