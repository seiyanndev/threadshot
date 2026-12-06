---
name: threadshot-listing
description: Write ready-to-post listings for Threadshot products from their photos - Instagram caption and hashtags, marketplace title and description, online-store copy, alt text, and a photo check. Use when the user asks for a listing, caption, post, description, hashtags or alt text for a product (any thrift item: tee, hoodie, jacket, jeans, dress, sneakers, bag...) in Threadshot, or names a product and says "write it up", "list it" or similar.
---

# Threadshot listing writer

Turn a Threadshot product's photos into listing copy the user can paste straight into their posts. You look at the photos yourself, so no API key or paid service is involved.

## 1. Find the product

Products live under `.data/files/users/<user>/products/<productId>/`. Each holds:
- `product.json`: `name`, `category`, `color`, and the seller's item details: `brand`, `size`, `condition` (`new-with-tags`, `new-without-tags`, `excellent`, `good`, `fair`), `price` (a decimal string like `"45.50"`) with `currency` (ISO code), `measurements` and `notes` (flaws and anything else a buyer should know). Any of these can be null or missing (older products, or the seller left it blank).
- one folder per photo, each with `original.jpg` and, once processed, `cutout-<n>.png` (cropped transparent cutout; use the newest if there are several)

Find the right one:
1. Glob `.data/files/users/*/products/*/product.json` and match the user's words against `name` (and `color`, `category`).
2. If nothing matches, or the user named no product, list what exists (name, category, number of photos; for folders without `product.json` say "unnamed product, N photos") and ask which. Don't guess between two plausible matches.

## 2. Read the user's style

If `listings/STYLE.md` exists, read it and follow it: shop name, currency, platforms, tone, shipping and payment lines, default hashtags, sizing notes. If it doesn't exist, use placeholders like `[price]` and `[shipping]`, and at the end offer to create it from `listings/STYLE.example.md` so next time is faster. Don't block on it.

## 3. Look at the photos

Read up to 6 images with the Read tool. Prefer each folder's newest `cutout-*.png`; use `original.jpg` when there's no cutout, or to read a size/care tag the cutout cropped tightly. Work out which photo is the front, back and details.

Note only what you can actually see:
- garment type, cut and fit (cropped, oversized, boxy, straight, wide-leg), closure (full zip, half zip, pullover, button fly), hood, collar, pockets, cuffs and hem
- for shoes: style, material, sole and wear on the sole; for bags: material, straps or handles, closure, lining and corners
- tag details when a tag shot exists (brand, size, material, country), and any flaw shown in a flaw shot, stated plainly
- colours and colour-blocking, stripes, piping, prints, embroidery, logos
- brand, size, material: **only if a logo or tag is clearly legible**
- condition you can see: fading, pilling, stains, marks, cracked prints. On a pre-owned item, say so plainly rather than hiding it.

## 4. Honesty rules

- **The seller's details win.** Anything set in `product.json` (brand, size, condition, price, measurements, notes) is a fact: use it as given, mark it (from details) in "Facts I used", and don't replace it with a guess from the photos. If a photo clearly contradicts it (the tag reads M, the details say L), keep the seller's value and raise the mismatch under "Before you post".
- Mention every flaw in `notes` in each listing, plainly.

- Never invent brand, size, material, measurements, era ("90s", "vintage") or price. Not in the details and not readable in the photos → leave a `[check: ...]` placeholder.
- Branded items: describe what's visible ("Adidas logo on chest, 3-stripe sleeves"). Don't claim "authentic", "original" or "official" unless the user confirmed it; resale platforms penalise unverified authenticity claims.
- Don't call a flaw-free item "brand new" when it's pre-owned.
- Hashtags must describe the item. No unrelated trending tags.

## 5. Write the listing

Save to `listings/<product-name-slug>.md` (create `listings/` if needed), using this structure:

```markdown
# <Product name>

**Facts I used** (from the photos; fix anything wrong, then ask me to rewrite)
- Type / colour / brand / size / material / condition / price, each marked (from details), (seen) or [check]

## Instagram
<hook line: what it is plus its best feature>
<2-4 short lines: fit, details, condition, size>
<call to action from STYLE.md, else "DM to buy · <price from details, else [price]>">

<15-20 hashtags in one block: brand, item type, style, colour, and local/resale tags from STYLE.md>

## Marketplace (Facebook Marketplace, Carousell, Vinted, eBay...)
**Title:** <max 80 characters: brand + item + key feature + size + colour>
**Description:**
<2-3 sentence summary>
- Size: ...
- Measurements: <from details, else pit to pit [check] cm · length [check] cm>
- Condition: ...
- Price: <from details, formatted in its currency, else [price]> · Shipping: [shipping]

## Online store (Shopify etc.)
**SEO title:** <max 60 characters>
**Meta description:** <max 155 characters>
**Description:**
<short paragraph, then 4-6 bullet features>

## Alt text
- <photo folder or angle>: <one sentence, max 125 characters, describing the photo for screen readers>

## Before you post
- <photo issues worth fixing: leftover background or wall hook in a cutout, a crooked shot, missing back or tag photo, a visible flaw that needs a close-up>, or "Photos look ready."
```

Count characters for the length-limited fields and stay within them.

## 6. Hand back

In your reply, give the file path, paste the Instagram caption (the part people copy most), and list every `[check]` placeholder the user still needs to fill. If they correct a fact, update the file. Rewrite all sections consistently, not just one.
