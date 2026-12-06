"use client";

import { startTransition, useActionState, useState, useTransition, type FormEvent } from "react";
import { Button, buttonClass, Chip, Field, Input, NightBlock, Paren, Select, Textarea } from "@/components/ui";
import { PRODUCT_STATUSES, type Currency, type ProductStatus } from "@/lib/constants";
import { DownloadButton } from "@/components/download-button";
import { exportQuery, fileSlug } from "@/lib/image/export-options";
import { formatPrice } from "@/lib/price";
import { useListingLook } from "../../products/[id]/listing-look";
import {
  deleteAlbumAction,
  saveAlbumAction,
  saveAlbumSiteAction,
  setAlbumItemsAction,
  setProductStatusAction,
} from "../actions";

export type PickItem = {
  id: string;
  name: string;
  size: string | null;
  priceCents: number | null;
  currency: Currency | null;
  status: ProductStatus;
  thumbUrl: string | null;
  hasPhotos: boolean;
};

const STATUS_LABELS: Record<ProductStatus, string> = { available: "available", reserved: "reserved", sold: "sold" };

export function AlbumEditor({
  album,
  initialIds,
  products,
  hasContact,
  username,
}: {
  album: { id: string; title: string; description: string | null; siteUrl: string | null };
  initialIds: string[];
  products: PickItem[];
  hasContact: boolean;
  username: string;
}) {
  const [ids, setIds] = useState(initialIds);
  const [statuses, setStatuses] = useState(() => new Map(products.map((p) => [p.id, p.status])));
  const [saving, startSaving] = useTransition();
  const [look] = useListingLook(username);

  const byId = new Map(products.map((p) => [p.id, p]));
  const inAlbum = ids.map((id) => byId.get(id)).filter((p): p is PickItem => Boolean(p));
  const others = products.filter((p) => !ids.includes(p.id));
  const withoutPhotos = inAlbum.filter((p) => !p.hasPhotos).length;

  function save(next: string[]) {
    setIds(next);
    startSaving(async () => {
      await setAlbumItemsAction(album.id, next);
    });
  }

  function move(index: number, by: number) {
    const next = [...ids];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved);
    save(next);
  }

  function setStatus(id: string, status: ProductStatus) {
    setStatuses((prev) => new Map(prev).set(id, status));
    startSaving(async () => {
      await setProductStatusAction(id, status);
    });
  }

  const query = exportQuery(look);

  return (
    <>
      <section className="rounded-[28px] bg-surface p-5 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Paren>pieces</Paren>
            <h2 className="display mt-3 text-5xl sm:text-6xl">what&rsquo;s in it</h2>
          </div>
          <Chip>{saving ? "saving…" : `${inAlbum.length} piece${inAlbum.length === 1 ? "" : "s"}`}</Chip>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:gap-10">
          <div>
            <p className="text-[15px] font-medium">in this album, in order</p>
            {inAlbum.length === 0 ? (
              <p className="mt-4 rounded-[18px] bg-soft px-5 py-6 text-[15px] text-muted">
                Nothing yet. Add pieces from the list.
              </p>
            ) : (
              <ol className="mt-4 flex flex-col gap-2">
                {inAlbum.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-[18px] border border-line p-2 pr-3">
                    <Thumb item={p} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{p.name}</p>
                      <p className="truncate text-sm text-muted">
                        <Facts item={p} />
                        {!p.hasPhotos ? <span className="text-danger"> · no finished photos</span> : null}
                      </p>
                    </div>
                    <Select
                      compact
                      aria-label={`Status of ${p.name}`}
                      value={statuses.get(p.id)}
                      onChange={(e) => setStatus(p.id, e.target.value as ProductStatus)}
                    >
                      {PRODUCT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </Select>
                    <div className="flex">
                      <IconButton label={`Move ${p.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                        ↑
                      </IconButton>
                      <IconButton
                        label={`Move ${p.name} down`}
                        disabled={i === inAlbum.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        ↓
                      </IconButton>
                      <IconButton label={`Remove ${p.name}`} onClick={() => save(ids.filter((id) => id !== p.id))}>
                        ×
                      </IconButton>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <p className="text-[15px] font-medium">add pieces</p>
            {others.length === 0 ? (
              <p className="mt-4 rounded-[18px] bg-soft px-5 py-6 text-[15px] text-muted">
                {products.length === 0 ? "You have no products yet." : "Every product is in this album."}
              </p>
            ) : (
              <ul className="mt-4 flex max-h-[34rem] flex-col gap-2 overflow-y-auto">
                {others.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-[18px] bg-soft p-2 pr-3">
                    <Thumb item={p} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{p.name}</p>
                      <p className="truncate text-sm text-muted">
                        <Facts item={p} />
                        {!p.hasPhotos ? " · no finished photos yet" : null}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => save([...ids, p.id])}>
                      add
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <NightBlock className="p-5 sm:p-10">
        <Paren tone="dark">share</Paren>
        <h2 className="display mt-3 text-5xl sm:text-6xl">put it out there</h2>
        <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-night-muted">
          Photos use your listing look from the product page (frame, background, username). Sold
          pieces stay in, marked sold.
          {withoutPhotos > 0
            ? ` ${withoutPhotos} piece${withoutPhotos === 1 ? " has" : "s have"} no finished photos and will be left out.`
            : ""}
        </p>

        <div className="mt-8 grid gap-3 lg:grid-cols-2">
          <div className="flex flex-col rounded-[22px] bg-white/[0.06] p-6 sm:p-8">
            <p className="text-sm text-night-muted">option 1</p>
            <h3 className="display mt-2 text-4xl">facebook album</h3>
            <ol className="mt-5 flex list-decimal flex-col gap-2 pl-5 text-[15px] leading-relaxed text-night-muted">
              <li>Download the photos: every piece&rsquo;s listing photos, numbered in album order.</li>
              <li>On Facebook, create a photo album and drop them all in.</li>
              <li>Paste each piece&rsquo;s caption from captions.txt in the zip.</li>
            </ol>
            <div className="mt-auto pt-8">
              <DownloadButton
                href={`/api/albums/${album.id}/export?kind=photos&${query}`}
                disabled={inAlbum.length === 0}
                className={buttonClass("inverse", "md")}
                errorClassName="text-white"
              >
                download photos + captions
              </DownloadButton>
            </div>
          </div>

          <div className="flex flex-col rounded-[22px] bg-white/[0.06] p-6 sm:p-8">
            <p className="text-sm text-night-muted">option 2</p>
            <h3 className="display mt-2 text-4xl">album website</h3>
            <p className="mt-5 text-[15px] leading-relaxed text-night-muted">
              One page with every piece, its photos, price, size and a message button, that you put
              online for free.
            </p>
            <ol className="mt-5 flex list-decimal flex-col gap-4 pl-5 text-[15px] leading-relaxed text-night-muted">
              <li>
                Pick its address. On Cloudflare Pages the address is the project name you choose, so you
                know it before uploading.
                <SiteAddressForm album={album} />
              </li>
              <li>Download the website.</li>
              <li>
                On Cloudflare Pages (Workers &amp; Pages → Create → Pages → Upload assets), create a project
                with that same name and upload the zip. Updating later: upload the new zip to the same
                project.
              </li>
            </ol>
            {!hasContact ? (
              <p className="mt-4 text-[15px] text-white">
                Add your Messenger or Instagram on the albums page first, so buyers can message you.
              </p>
            ) : null}
            <div className="mt-auto flex flex-wrap gap-2 pt-8">
              <DownloadButton
                href={`/api/albums/${album.id}/export?kind=site&${query}`}
                disabled={inAlbum.length === 0}
                className={buttonClass("inverse", "md")}
                errorClassName="text-white"
              >
                download website
              </DownloadButton>
            </div>
            {album.siteUrl ? <ShareLinks url={album.siteUrl} /> : null}
          </div>
        </div>
      </NightBlock>

      <AlbumDetails album={album} />
    </>
  );
}

/** Facebook's own share box needs no app; its Messenger "send" dialog does, so it's left out. */
function ShareLinks({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const encoded = encodeURIComponent(url);
  return (
    <div className="mt-6 border-t border-white/15 pt-6">
      <p className="truncate text-[15px]">{url}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="inverse-outline"
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "copied" : "copy link"}
        </Button>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encoded}`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass("inverse-outline", "sm")}
        >
          share on facebook
        </a>
        <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass("inverse-outline", "sm")}>
          open
        </a>
      </div>
    </div>
  );
}

function AlbumDetails({ album }: { album: { id: string; title: string; description: string | null; siteUrl: string | null } }) {
  const [state, action, pending] = useActionState(saveAlbumAction.bind(null, album.id), undefined);
  const [deleting, startDeleting] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    // Submitted by hand rather than through the form's action, so React doesn't reset the fields.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <section className="rounded-[28px] bg-surface p-5 sm:p-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
        <div>
          <Paren>details</Paren>
          <h2 className="display mt-3 text-5xl sm:text-6xl">about this drop</h2>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed">
            The title and note open the album website.
          </p>
        </div>
        <form onSubmit={submit} className="grid gap-5">
          <Field label="Title" htmlFor="a-title">
            <Input id="a-title" name="title" required maxLength={80} defaultValue={album.title} />
          </Field>
          <Field label="Note to buyers" htmlFor="a-description" hint="Shipping, meet-ups, how to reserve, when the drop goes live.">
            <Textarea
              id="a-description"
              name="description"
              maxLength={600}
              rows={3}
              defaultValue={album.description ?? ""}
              placeholder="All pieces washed and measured flat. Ships nationwide; meet-ups in Makati on weekends."
            />
          </Field>
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={pending}>
              {pending ? "saving…" : "save details"}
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
            <Button
              type="button"
              variant="danger"
              size="sm"
              className="ml-auto"
              disabled={deleting}
              onClick={() => {
                if (!confirm("Delete this album? Its pieces and their photos stay.")) return;
                startDeleting(() => deleteAlbumAction(album.id));
              }}
            >
              {deleting ? "deleting…" : "delete album"}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Thumb({ item }: { item: PickItem }) {
  return (
    <div className="size-14 shrink-0 overflow-hidden rounded-[12px] bg-surface">
      {item.thumbUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked file route
        <img src={item.thumbUrl} alt="" className="size-full object-contain p-1" />
      ) : null}
    </div>
  );
}

function Facts({ item }: { item: PickItem }) {
  const parts = [
    item.priceCents !== null && item.currency ? formatPrice(item.priceCents, item.currency) : null,
    item.size ? `size ${item.size}` : null,
  ].filter(Boolean);
  return <>{parts.length ? parts.join(" · ") : "no price or size yet"}</>;
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-9 items-center justify-center rounded-full text-lg transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-25"
    >
      {children}
    </button>
  );
}

/** The album website's address, set before downloading so link previews work from the first upload. */
function SiteAddressForm({ album }: { album: { id: string; title: string; siteUrl: string | null } }) {
  const [state, action, pending] = useActionState(saveAlbumSiteAction.bind(null, album.id), undefined);
  const suggestion = `${fileSlug(album.title)}.pages.dev`;
  return (
    <form
      // Submitted by hand rather than through the form's action, so React doesn't reset the field.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="mt-3 flex flex-wrap items-center gap-2"
    >
      <Input
        tone="dark"
        name="siteUrl"
        aria-label="Site address"
        inputMode="url"
        spellCheck={false}
        maxLength={200}
        defaultValue={album.siteUrl ?? ""}
        placeholder={suggestion}
        className="h-10 min-w-0 flex-1 basis-56 rounded-full text-[15px]"
      />
      <Button type="submit" variant="inverse-outline" size="sm" disabled={pending}>
        {pending ? "saving…" : "save"}
      </Button>
      {state?.error ? (
        <span role="alert" className="w-full text-[15px] text-white">
          {state.error}
        </span>
      ) : state?.savedAt ? (
        <span role="status" className="w-full text-[15px] text-white">
          saved. Download the website next.
        </span>
      ) : !album.siteUrl ? (
        <span className="w-full text-sm">Without one, the site still works, but Facebook shows no preview picture.</span>
      ) : null}
    </form>
  );
}
