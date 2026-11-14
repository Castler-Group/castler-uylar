# Castler — Tayyor uy loyihalari

Public catalog of Castler's ready-made house plans (like 1000proektov.uz):
filterable catalog, a page per house (photos, floor-by-floor room areas,
rough build cost), and a "Loyihani muhokama qilish" form that posts the
lead to the **Castler | Leads** Telegram group. Uzbek (default) and Russian.

Separate project from castler.uz (`~/Desktop/castler-site`), but shares its
Sanity project/dataset so house photos can reuse images already uploaded there.

## Adding and editing houses

**Admin page — `/admin`** (Uzbek, one shared password): list of houses, add /
edit / delete a house (details, prices, sizes, photos, floor plans with rooms,
build-cost table) and the site settings (phone, Telegram, Instagram, address,
"what's included"). Photos are shrunk in the browser to ≤2560px before upload;
click a photo to mark the house's centre and the site crops around it.
Saving refreshes the public pages straight away.

- Password: `ADMIN_PASSWORD` in `.env.local`. Changing it signs everyone out
  (it is part of the key that signs the 14-day session cookie,
  `ADMIN_SESSION_SECRET`).
- Every admin page, server action (`app/admin/actions.ts`) and the upload
  route checks the session itself (`lib/admin/session.ts`).
- Untick **Namuna** once a house has real numbers, or it keeps its badge.

`/studio` (Sanity Studio, English, needs a Sanity account) edits the same
data and stays available as a backup.

## Budget levels (Premium / Komfort / Hamyonbop)

The home page opens with three budget levels, and each has its own page
(`/uz/premium-uy-loyihalari`, …). A house's level is the **Daraja** field in
`/admin`. Left on "Avtomatik", the site works it out from the total area:
1 000 m² and up is Premium, 600 m² and up is Komfort, anything smaller is
Hamyonbop. The thresholds and the wording live in `lib/tiers.ts`.

## Picture protection

House photos and floor plans are never linked from Sanity directly. Every
picture goes through `/media/<token>` (`app/media/[token]/route.ts`), which
caps it at 1920px and burns a repeating Castler watermark into it, so a saved
file, a dragged-out image and a screenshot all carry the mark. The token is
the original address encrypted with `MEDIA_SECRET` (falls back to
`ADMIN_SESSION_SECRET`); changing that secret changes every picture address.
On the page itself pictures can't be dragged, and the gallery, the full-screen
viewer and the plans have no right-click / long-press menu.

A browser cannot stop someone taking a screenshot — the watermark is what
makes the screenshot useless to a competitor. The Sanity dataset itself is
still public (castler.uz reads it too), so someone who knows the project ID
and the query language could still list the originals; closing that means
making the dataset private and giving both sites a read token.

To change how strong the mark is, edit the two `opacity` values in
`watermarkTile()` in the route.

## Running locally

```bash
npm run dev -- -p 3333
```

Port 3333 is already allowed in Sanity's CORS settings, so `/studio` works locally.

`.env.local` needs: `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`,
`SANITY_API_TOKEN` (write access — used by /admin and the seed script),
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `ADMIN_PASSWORD`,
`ADMIN_SESSION_SECRET`, optionally `MEDIA_SECRET` (see Picture protection),
and on the host `NEXT_PUBLIC_SITE_URL` (the final
domain). Use a new, strong `ADMIN_PASSWORD` on the live site.

## Sample content

`scripts/seed-sample-houses.mjs` created 10 sample houses (№ 101–110) from
castler.uz's residential projects, plus the Site settings document. Their
sizes, rooms and prices are placeholders. Re-running it never overwrites
edits unless `--force` is passed.
