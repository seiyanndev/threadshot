"use client";

import { useActionState } from "react";
import { Button, Field, Input, Select } from "@/components/ui";
import { createProductAction } from "./actions";
import { CATEGORY_GROUPS, CATEGORY_LABELS } from "./labels";

/** Sits on a black block, so every control uses the dark tone. */
export function NewProductForm() {
  const [state, formAction, pending] = useActionState(createProductAction, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <Field label="Product name" htmlFor="name" tone="dark">
        <Input id="name" name="name" tone="dark" required maxLength={120} placeholder="Vintage Levi's 501 jeans" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type" htmlFor="category" tone="dark">
          <Select id="category" name="category" tone="dark" defaultValue="t-shirt">
            {CATEGORY_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label} className="text-foreground">
                {g.items.map((c) => (
                  <option key={c} value={c} className="text-foreground">
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label="Colour" htmlFor="color" tone="dark">
          <Input id="color" name="color" tone="dark" maxLength={60} placeholder="Washed blue" />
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
