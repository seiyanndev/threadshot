"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui";
import { deleteProductAction } from "../actions";

export function DeleteProductButton({ productId }: { productId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="danger"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (!confirm("Delete this product and all its photos? This can't be undone.")) return;
        startTransition(() => deleteProductAction(productId));
      }}
    >
      {pending ? "deleting…" : "delete product"}
    </Button>
  );
}
