# Threadshot

Turns photos of thrift finds (tops, jackets, jeans, shorts, dresses, shoes, bags and accessories) into clean, square product cutouts for resale listings, and later into ready-to-post mockups.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in BETTER_AUTH_SECRET and THREADSHOT_LOCAL_TOKEN (commands are in the file)
npm run dev                  # http://localhost:3100
```

Then open http://localhost:3100, create an account, add a product and drop in your photos.

There is nothing else to set up. The database (PGlite, which is Postgres running inside Node), uploaded photos and the background-removal model are stored in `.data/`. Migrations run automatically.

## How a photo is processed

1. **Upload** (`POST /api/products/[id]/images`): sharp applies the camera's rotation, removes metadata, limits the long edge to 2400 px, saves a JPEG and queues the photo.
2. **Background removal** happens on the server ([birefnet.ts](src/lib/image/birefnet.ts)). It uses BiRefNet Lite, which is MIT-licensed and runs on the CPU with ONNX Runtime. Photos are processed one at a time, in about a minute each, using up to 3 GB of RAM while they run. The model (224 MB) downloads to `.data/models/` on first use and is unloaded after 2 minutes idle.
3. **Cleanup** ([refine.ts](src/lib/image/refine.ts)): half-transparent areas inside the garment become solid, stray specks are removed, and small enclosed holes are filled.
4. **Finish** ([process.ts](src/lib/image/process.ts)): two files are stored. The *matte* is the full-size transparent PNG, aligned with the original. The *cutout* is cropped to the garment and centred on a square canvas.
5. **Touch up** (optional): use the brush in the app, or the Claude Code skill below.

## Claude Code skills

These are in `.claude/skills/` and load automatically when you run Claude Code in this folder.

- **threadshot-cutout**: *"check the cutouts for the windbreaker"*. Claude inspects each cutout and fixes leftover wall, hooks, halos and missing parts using [scripts/cutout.mjs](scripts/cutout.mjs), then saves the results back into the app. It needs the app running and `THREADSHOT_LOCAL_TOKEN` set.
- **threadshot-listing**: *"write a listing for the windbreaker"*. Claude writes Instagram, marketplace and online-store copy from the photos into `listings/`. Fill in `listings/STYLE.example.md` and save it as `listings/STYLE.md` to set your shop's voice.

## Layout

| Path | What it is |
|---|---|
| `src/lib/db/` | Drizzle schema and database client |
| `src/lib/data/products.ts` | All product and image queries, filtered by user |
| `src/lib/storage.ts` | File storage (local disk now, R2 later) |
| `src/lib/image/` | Background removal, job queue, cleanup and crop |
| `src/lib/api-auth.ts` | API auth: your browser session, or the local token |
| `src/app/(app)/products/` | Products list, product page and touch-up editor |
| `src/app/api/` | Upload, process, cutout, image, engine and file routes |
| `scripts/cutout.mjs` | Command-line tool used by the cutout skill |

## Changing the schema

Edit `src/lib/db/schema.ts`, then run `npm run db:generate`. The new migration is applied the next time the app starts.

## Before opening it to other sellers

- Move the database to a hosted Postgres such as Neon or Supabase and storage to R2, and set `ALLOW_SIGNUPS`.
- Background removal uses CPU and RAM on the server. With many users, run it in a separate worker, or move it to a hosted model such as BiRefNet on fal.ai.
- `THREADSHOT_LOCAL_TOKEN` gives full access to every user's photos. Leave it unset on a shared server.
