// Prices are stored as integers: the amount ×100 ("cents"), whatever the currency.
// Shared by server and browser code.

/** "45", "45.5", "1,250.00" or "$45" → 4550-style cents; "" → null; anything else → NaN. */
export function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[\s,$€£¥₱]/g, "");
  if (cleaned === "") return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(cleaned)) return NaN;
  return Math.round(Number(cleaned) * 100);
}

/** 4550 → "45.50" (for an input field), whole amounts without decimals: 4500 → "45". */
export function priceInput(cents: number | null) {
  if (cents === null) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

/** 4550, "USD" → "$45.50"; 4500 → "$45". */
export function formatPrice(cents: number, currency: string) {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
