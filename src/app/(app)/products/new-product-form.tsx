"use client";

import { useActionState } from "react";
import { PRODUCT_CATEGORIES } from "@/lib/constants";
import { Button, Field, Input, Select } from "@/components/ui";
import { createProductAction } from "./actions";
import { CATEGORY_LABELS } from "./labels";

/** Sits on a black block, so every control uses the dark tone. */
export function NewProductForm() {
  const [state, formAction, pending] = useActionState(createProductAction, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <Field label="Product name" htmlFor="name" tone="dark">
        <Input id="name" name="name" tone="dark" required maxLength={120} placeholder="Heavyweight logo hoodie" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type" htmlFor="category" tone="dark">
          <Select id="category" name="category" tone="dark" defaultValue="hoodie">
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c} className="text-foreground">
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Colour" htmlFor="color" tone="dark">
          <Input id="color" name="color" tone="dark" maxLength={60} placeholder="Forest green" />
        </Field>
      </div>
      {state?.error ? (
        <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-[15px] text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" variant="inverse" disabled={pending} className="mt-2 w-full">
        {pending ? "creating…" : "create and add photos"}
      </Button>
    </form>
  );
}
