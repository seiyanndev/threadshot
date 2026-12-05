"use client";

import { useActionState } from "react";
import { PRODUCT_CATEGORIES } from "@/lib/constants";
import { Button, Field, Input, Select } from "@/components/ui";
import { createProductAction } from "./actions";
import { CATEGORY_LABELS } from "./labels";

export function NewProductForm() {
  const [state, formAction, pending] = useActionState(createProductAction, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Product name" htmlFor="name">
        <Input id="name" name="name" required maxLength={120} placeholder="Heavyweight logo hoodie" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type" htmlFor="category">
          <Select id="category" name="category" defaultValue="hoodie">
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Colour" htmlFor="color">
          <Input id="color" name="color" maxLength={60} placeholder="Forest green" />
        </Field>
      </div>
      {state?.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create and add photos"}
      </Button>
    </form>
  );
}
