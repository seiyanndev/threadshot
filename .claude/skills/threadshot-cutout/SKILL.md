---
name: threadshot-cutout
description: Check and fix Threadshot product cutouts (background removal results). Finds leftover background (wall hooks, wall patches, colour halos), missing garment parts and specks, fixes them, and saves the result back to the app. Use when the user asks to check, clean up, fix or redo cutouts or background removal for a product or photo, or says a cutout still has background in it.
---

# Threadshot cutout fixer

The app removes backgrounds automatically with BiRefNet when photos are uploaded. You are the quality check: inspect each cutout, fix what's wrong with the `scripts/cutout.mjs` tool, and save the result back into the app.

You don't paint pixels yourself. The tool does the pixel work, and you decide where and what by looking at previews with percent grids. Keep edits within regions you can see clearly.

Run every command from the project root. The app must be running (`npm run dev`) for `list` status, `save` and `rerun`. If it isn't, tell the user to start it.

## 1. Find the photos

```
node scripts/cutout.mjs list [search words]
```
Shows each product with its images: id prefix, angle and status. If the user named no product, list all of them and ask which, unless there's only one. Status `processing` means the server is still working on it: wait about 30 s and list again. Don't edit those. If a photo is `failed`, or `uploaded` with no cutout yet, run `rerun <id>`.

## 2. Inspect each cutout

```
node scripts/cutout.mjs preview <id>                 whole photo
node scripts/cutout.mjs preview <id> 40,0,75,30      zoom into a region (x0,y0,x1,y1 in %)
```
Open the printed PNG path with Read. The cutout sits on **magenta**, so anything that isn't magenta was kept. Grid labels are percent coordinates of the full photo, even on zoomed views.

Look for, in this order:
1. **Leftover background objects**: wall hooks, nails, door frames, furniture, other clothes, tape.
2. **Leftover wall patches**: wall-coloured areas next to the garment, especially around the hanger, under the arms and between the sleeves and body.
3. **Halos**: a thin wall-coloured fringe along the outline.
4. **Missing garment parts**: magenta where the garment should be (stripes, light prints, drawstrings, zip pulls). Compare against the original by zooming with `sample`, or by remembering the earlier preview.
5. **Specks**: small floating dots away from the garment.

Zoom into every suspicious area before editing. Whole-photo previews hide halos.

**Keep the hanger** unless the user asks you to remove it. The user wants it kept. A wall hook the hanger hangs from is background, so remove that.

## 3. Fix

Edits go to a **draft**. The app keeps showing the saved cutout until you `save`.

```
node scripts/cutout.mjs sample <id> x0,y0,x1,y1      colours in a region (to get the wall colour)
node scripts/cutout.mjs edit <id> '<ops JSON>'       apply ops to the draft, prints a new preview
```

Ops, with coordinates in percent:
- `{"op":"erase","rect":[x0,y0,x1,y1]}` or `{"op":"erase","poly":[[x,y],...]}`: remove a region. Use a polygon that follows the object when it's close to the garment or the hanger; keep 0.5–1% away from parts you want to keep.
- `{"op":"restore","rect"|"poly":...}`: bring the original photo back in a region (missing garment parts). Restore brings back the wall too, so keep the shape tight to the garment.
- `{"op":"erase-color","color":"#rrggbb","tolerance":40,"rect":[...]}`: remove pixels whose original colour is close to `color`. Best for wall patches. Get `color` from `sample` on a clearly-wall area. Always limit it to a region, never the whole photo, and check the garment has no similar colours inside it. Tolerance 30–60; start low.
- `{"op":"defringe","color":"#rrggbb","tolerance":50,"width":6}`: remove wall-coloured halo pixels within `width` px of the background only. Safe on the whole photo when the garment colour is clearly different from the wall.
- `{"op":"remove-islands"}`: drop small specks.
- `{"op":"reset"}`: throw the draft away and start again from the saved cutout. Put it first in a list to restart.

Several ops can go in one array. They run in order.

**Choosing between them:**
- If the leftover and the part you want to keep **differ in colour** (white wall hook behind a black hanger, green wall next to a navy sleeve), use `erase-color` limited to a tight `rect` around the leftover. It follows the exact edge where they overlap, which a hand-placed shape can't.
- If they're the **same colour**, use `erase` with a `poly` that follows the object, staying clear of the garment and hanger.
- Run `remove-islands` only before erasing objects the hanger or garment touches, or not at all. Erasing such an object (e.g. the wall hook the hanger loops around) can split off part of the hanger, and `remove-islands` would then delete it.
- Parts of the hanger hidden behind a removed object (e.g. the tip of the hook) were never photographed, so they can't be restored. Leave that gap rather than inventing it.

After every `edit`, look at the new preview, zoomed where you changed things. If an edit ate into the garment, `reset` and try a smaller region or lower tolerance. Don't stack corrections on a damaged draft.

## 4. Save, or rerun

- When it looks right: `node scripts/cutout.mjs save <id>`. It replaces the cutout in the app, which re-crops and re-centres it.
- If the cutout is badly wrong (large parts of the garment missing, or half the wall kept), editing won't save it. Run `rerun <id>` once. If it's still bad, tell the user the photo needs reshooting and why (e.g. garment colour too close to the wall, too dark, cropped off).
- To abandon a draft: `discard <id>`.

## 5. Report

For each photo, say in a line what you fixed (e.g. "removed the wall hook above the hanger and the green halo on the right shoulder"), or that it was already clean. Mention anything you chose not to touch and why, and anything only a reshoot can fix. The user can fine-tune any cutout by hand with **Touch up** in the app.
