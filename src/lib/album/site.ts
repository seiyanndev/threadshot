import "server-only";
import type { Currency, ProductCondition, ProductStatus } from "@/lib/constants";
import { formatPrice } from "@/lib/price";

/**
 * The album website: one self-contained index.html (plus the photos next
 * to it) that a seller can upload to any static host, like Cloudflare
 * Pages or Netlify. Styled like the app: Inter Tight, monochrome, cards.
 */

export type SitePiece = {
  name: string;
  brand: string | null;
  size: string | null;
  condition: ProductCondition | null;
  priceCents: number | null;
  currency: Currency | null;
  measurements: string | null;
  notes: string | null;
  status: ProductStatus;
  /** Photo paths relative to index.html, first one is the cover. */
  photos: string[];
};

export type SiteInput = {
  title: string;
  description: string | null;
  /** Absolute address the site will live at, if known; makes link previews work. */
  siteUrl: string | null;
  shopName: string | null;
  messenger: string | null;
  instagram: string | null;
  pieces: SitePiece[];
  /** Pixel size of every photo (they all share one look). */
  photoSize: { width: number; height: number };
};

const CONDITION_TEXT: Record<ProductCondition, string> = {
  "new-with-tags": "new with tags",
  "new-without-tags": "new without tags",
  excellent: "excellent",
  good: "good",
  fair: "fair, see notes",
};

export function albumSiteHtml(input: SiteInput) {
  const { title, description, siteUrl, shopName, messenger, instagram, pieces, photoSize } = input;
  const available = pieces.filter((p) => p.status === "available").length;
  const summary =
    description?.trim() ||
    `${pieces.length} piece${pieces.length === 1 ? "" : "s"}${shopName ? ` from ${shopName}` : ""}. Message to buy.`;
  const ogImage = siteUrl ? `${siteUrl}/og.jpg` : "og.jpg";

  const contact = (piece?: SitePiece) => {
    const links: string[] = [];
    if (messenger) {
      const text = piece ? `?text=${encodeURIComponent(`Hi! Is the ${piece.name} still available?`)}` : "";
      links.push(
        `<a class="btn" href="https://m.me/${esc(messenger)}${text}" target="_blank" rel="noopener">message on messenger</a>`,
      );
    }
    if (instagram) {
      links.push(
        `<a class="btn ${messenger ? "btn-outline" : ""}" href="https://ig.me/m/${esc(instagram)}" target="_blank" rel="noopener">instagram</a>`,
      );
    }
    return links.join("");
  };

  const cards = pieces
    .map((p, i) => {
      const facts = [
        p.brand,
        p.size ? `size ${p.size}` : null,
        p.condition ? CONDITION_TEXT[p.condition] : null,
      ].filter(Boolean) as string[];
      const price = p.priceCents !== null && p.currency ? formatPrice(p.priceCents, p.currency) : null;
      const sold = p.status !== "available";
      const photos = p.photos
        .map(
          (src, j) =>
            `<img src="${esc(src)}" alt="${esc(`${p.name}, photo ${j + 1} of ${p.photos.length}`)}" loading="${i < 2 ? "eager" : "lazy"}" width="${photoSize.width}" height="${photoSize.height}">`,
        )
        .join("");
      return `
      <article class="card${sold ? " is-gone" : ""}" id="piece-${i + 1}">
        <div class="photos" tabindex="0" aria-label="${esc(`Photos of ${p.name}`)}">${photos}</div>
        ${p.photos.length > 1 ? `<p class="hint">${p.photos.length} photos, swipe</p>` : ""}
        <div class="body">
          <div class="row">
            <h2>${esc(p.name)}</h2>
            ${sold ? `<span class="chip chip-ink">${p.status}</span>` : price ? `<span class="chip chip-ink">${esc(price)}</span>` : ""}
          </div>
          ${facts.length ? `<p class="facts">${facts.map(esc).join(" · ")}</p>` : ""}
          ${p.measurements ? `<p class="small"><span class="muted">measurements</span> ${esc(p.measurements)}</p>` : ""}
          ${p.notes ? `<p class="small"><span class="muted">notes</span> ${esc(p.notes)}</p>` : ""}
          ${!sold && (messenger || instagram) ? `<div class="actions">${contact(p)}</div>` : ""}
        </div>
      </article>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}${shopName ? ` · ${esc(shopName)}` : ""}</title>
<meta name="description" content="${esc(summary)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(summary)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
${siteUrl ? `<meta property="og:url" content="${esc(siteUrl)}/">\n<link rel="canonical" href="${esc(siteUrl)}/">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400..700&display=swap" rel="stylesheet">
<style>
  :root { --bg: #f4f4f4; --surface: #fff; --ink: #121212; --muted: #6a6a6a; --soft: #ececec; --night-muted: #9a9a9a; }
  * { box-sizing: border-box; margin: 0; }
  body { background: var(--bg); color: var(--ink); font-family: "Inter Tight", system-ui, sans-serif;
    font-feature-settings: "ss01", "cv11"; -webkit-font-smoothing: antialiased; }
  .wrap { max-width: 1440px; margin: 0 auto; padding: 12px; display: flex; flex-direction: column; gap: 12px; }
  .display { font-weight: 650; letter-spacing: -0.055em; line-height: 0.88; text-transform: lowercase; text-wrap: balance; }
  .hero { background: var(--ink); color: #fff; border-radius: 28px; padding: 28px 24px 32px; }
  .hero .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; font-size: 15px; }
  .logo { font-size: 1.6rem; }
  .hero h1 { margin-top: clamp(48px, 9vh, 120px); font-size: clamp(3.25rem, 11vw, 9.5rem); max-width: 14ch; }
  .hero p { margin-top: 24px; max-width: 46ch; font-size: 17px; line-height: 1.55; color: #e6e6e6; }
  .hero .actions { margin-top: 28px; }
  .count { color: var(--night-muted); }
  .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); }
  .card { background: var(--surface); border-radius: 22px; padding: 8px; display: flex; flex-direction: column; }
  .photos { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; border-radius: 16px; background: var(--soft);
    scrollbar-width: none; }
  .photos::-webkit-scrollbar { display: none; }
  .photos img { flex: 0 0 100%; width: 100%; height: auto; aspect-ratio: auto; scroll-snap-align: start; display: block; }
  .photos:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  .hint { font-size: 13px; color: var(--muted); padding: 8px 8px 0; }
  .body { padding: 12px 8px 8px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
  .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  h2 { font-size: 1.75rem; font-weight: 650; letter-spacing: -0.04em; line-height: 0.95; text-transform: lowercase; }
  .facts { font-size: 15px; }
  .small { font-size: 15px; line-height: 1.5; }
  .muted { color: var(--muted); }
  .chip { display: inline-flex; align-items: center; height: 32px; padding: 0 14px; border-radius: 999px; font-size: 14px;
    white-space: nowrap; border: 1px solid var(--ink); }
  .chip-ink { background: var(--ink); color: #fff; }
  .actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: auto; padding-top: 8px; }
  .btn { display: inline-flex; align-items: center; height: 40px; padding: 0 18px; border-radius: 999px; font-size: 15px;
    text-decoration: none; background: var(--ink); color: #fff; border: 1px solid var(--ink); }
  .btn-outline { background: transparent; color: var(--ink); }
  .hero .btn { background: #fff; color: var(--ink); border-color: #fff; }
  .hero .btn-outline { background: transparent; color: #fff; }
  .btn:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
  .is-gone .photos { opacity: 0.45; }
  footer { background: var(--ink); color: #fff; border-radius: 28px; padding: 32px 24px; display: flex; flex-wrap: wrap;
    justify-content: space-between; align-items: flex-end; gap: 16px; }
  footer .big { font-size: clamp(3rem, 10vw, 7rem); }
  footer p { color: var(--night-muted); font-size: 15px; }
  @media (min-width: 640px) { .wrap { padding: 16px; gap: 16px; } .grid { gap: 16px; } .hero { padding: 32px 40px 48px; }
    footer { padding: 40px; } }
</style>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div class="top">
      <span class="display logo">${esc(shopName || "threadshot")}</span>
      <span class="count">${available} of ${pieces.length} available</span>
    </div>
    <h1 class="display">${esc(title)}</h1>
    ${description ? `<p>${esc(description)}</p>` : ""}
    ${messenger || instagram ? `<div class="actions">${contact()}</div>` : ""}
  </header>
  <main class="grid">${cards}
  </main>
  <footer>
    <span class="display big">${esc(shopName || "threadshot")}</span>
    <p>photos made with threadshot</p>
  </footer>
</div>
</body>
</html>
`;
}

function esc(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
