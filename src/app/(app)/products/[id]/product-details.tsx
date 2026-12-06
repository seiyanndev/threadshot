"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, Input, Paren, Select, Textarea } from "@/components/ui";
import {
  CURRENCIES,
  PRODUCT_CONDITIONS,
  PRODUCT_STATUSES,
  type Currency,
  type ProductCategory,
  type ProductCondition,
  type ProductStatus,
} from "@/lib/constants";
import { priceInput } from "@/lib/price";
import { saveProductDetailsAction } from "../actions";
import { CATEGORY_GROUPS, CATEGORY_LABELS, CONDITION_LABELS } from "../labels";

const CURRENCY_KEY = "threadshot.currency";

export type ProductDetailsValues = {
  id: string;
  name: string;
  category: ProductCategory;
  color: string | null;
  brand: string | null;
  size: string | null;
  condition: ProductCondition | null;
  priceCents: number | null;
  currency: Currency | null;
  measurements: string | null;
  notes: string | null;
  status: ProductStatus;
};

/** Everything buyers ask about. The listing writer reads these from product.json. */
export function ProductDetails({ product }: { product: ProductDetailsValues }) {
  const [state, action, pending] = useActionState(saveProductDetailsAction.bind(null, product.id), undefined);
  const [dirty, setDirty] = useState(false);
  const currency = useRef<HTMLSelectElement>(null);

  // No price yet: start from the currency this seller used last.
  useEffect(() => {
    if (product.currency || !currency.current) return;
    try {
      const last = localStorage.getItem(CURRENCY_KEY);
      if (last && (CURRENCIES as readonly string[]).includes(last)) currency.current.value = last;
    } catch {
      // Storage blocked: keep the default.
    }
  }, [product.currency]);

  function submit(event: FormEvent<HTMLFormElement>) {
    // Submitted by hand rather than through the form's action, so React doesn't reset the fields.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (String(data.get("price") ?? "").trim()) {
      try {
        localStorage.setItem(CURRENCY_KEY, String(data.get("currency")));
      } catch {
        // Storage blocked: nothing to remember.
      }
    }
    setDirty(false);
    startTransition(() => action(data));
  }

  const failed = Boolean(state?.error) && !pending && !dirty;
  const status = pending
    ? "saving…"
    : dirty
      ? "unsaved changes"
      : (state?.error ?? (state?.savedAt ? "saved" : null));

  return (
    <section className="rounded-[28px] bg-surface p-5 sm:p-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
        <div>
          <Paren>details</Paren>
          <h2 className="display mt-3 text-5xl sm:text-6xl">what buyers ask</h2>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed">
            Brand, size, condition, price and measurements. Fill in what you know; the listing writer
            uses these instead of guessing from the photos.
          </p>
        </div>

        <form onSubmit={submit} onChange={() => setDirty(true)} className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Product name" htmlFor="d-name">
              <Input id="d-name" name="name" required maxLength={120} defaultValue={product.name} />
            </Field>
          </div>

          <Field label="Type" htmlFor="d-category">
            <Select id="d-category" name="category" defaultValue={product.category}>
              {CATEGORY_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Colour" htmlFor="d-color">
            <Input id="d-color" name="color" maxLength={60} defaultValue={product.color ?? ""} placeholder="Washed blue" />
          </Field>

          <Field label="Brand" htmlFor="d-brand">
            <Input id="d-brand" name="brand" maxLength={60} defaultValue={product.brand ?? ""} placeholder="Levi's" />
          </Field>
          <Field label="Size" htmlFor="d-size" hint="As on the tag; add the fit if it runs off.">
            <Input id="d-size" name="size" maxLength={40} defaultValue={product.size ?? ""} placeholder="W32 L30, fits like a 31" />
          </Field>

          <Field label="Status" htmlFor="d-status" hint="Shared albums mark reserved and sold pieces.">
            <Select id="d-status" name="status" defaultValue={product.status}>
              {PRODUCT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Condition" htmlFor="d-condition">
            <Select id="d-condition" name="condition" defaultValue={product.condition ?? ""}>
              <option value="">Not set</option>
              {PRODUCT_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Price" htmlFor="d-price">
            <div className="flex gap-2">
              <Input
                id="d-price"
                name="price"
                inputMode="decimal"
                autoComplete="off"
                defaultValue={priceInput(product.priceCents)}
                placeholder="45"
                className="min-w-0 flex-1"
              />
              <Select
                ref={currency}
                name="currency"
                aria-label="Currency"
                defaultValue={product.currency ?? "USD"}
                className="w-28 shrink-0"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </Field>

          <div className="sm:col-span-2">
            <Field label="Measurements" htmlFor="d-measurements" hint="Measured flat. Buyers trust these over the size tag.">
              <Textarea
                id="d-measurements"
                name="measurements"
                maxLength={300}
                rows={2}
                defaultValue={product.measurements ?? ""}
                placeholder="Pit to pit 56 cm, length 70 cm, sleeve 62 cm"
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Notes and flaws" htmlFor="d-notes" hint="Anything a buyer should know before paying.">
              <Textarea
                id="d-notes"
                name="notes"
                maxLength={1000}
                rows={3}
                defaultValue={product.notes ?? ""}
                placeholder="Small mark on the left cuff (see the flaw photo). Made in USA, 100% cotton."
              />
            </Field>
          </div>

          <div className="flex items-center gap-4 sm:col-span-2">
            <Button type="submit" disabled={pending}>
              save details
            </Button>
            {status ? (
              <p
                role={failed ? "alert" : "status"}
                className={failed ? "text-[15px] text-danger" : "text-[15px] text-muted"}
              >
                {status}
              </p>
            ) : null}
          </div>
        </form>
      </div>
    </section>
  );
}
