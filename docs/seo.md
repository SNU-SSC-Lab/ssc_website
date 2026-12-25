# Website SEO

Production origin: `https://www.snussc.com`.

## Architecture and changes

Next.js 16.2.4, App Router. Root layouts live at `app/[locale]/layout.tsx`
and `app/(language-gate)/layout.tsx`. There is no shared `app/layout.tsx`,
Pages Router, i18n middleware, or routing library. `lib/site-data.ts` defines
`ko` and `en`. `/` has no page of its own: it 307-redirects to `/ko` or `/en`
by the `ssc-language` cookie, else `Accept-Language`, else English
(`lib/locale-choice.mjs`). It is therefore the hreflang `x-default` target but
not a sitemap entry. Locale routes render `<html lang>` on the server.

| Files | Added or fixed |
| --- | --- |
| `lib/seo.ts` | Official origin; localized titles/descriptions; page canonicals and hreflang; Open Graph/Twitter metadata; optional sharing image; Organization data. |
| `app/[locale]/layout.tsx` | Production metadata base, localized defaults, title template, indexing policy, WebSite and Organization JSON-LD. |
| `app/(language-gate)/layout.tsx` | Root-route metadata and JSON-LD (the route itself only redirects). |
| `app/[locale]/page.tsx` | Homepage metadata with self-canonicals and matching social titles. |
| `app/[locale]/{about,programs,schedule,gallery,news,members,contact}/page.tsx` | Individual metadata for all seven sections; schedule keeps its `text/calendar` alternate to `/schedule.ics`. Members titles lead with "Members" because that page is English-only. |
| `app/[locale]/gallery/[slug]/page.tsx` | Album canonical/hreflang via `albumMetadata`, cover photo as OG/Twitter image; English pages without English copy get their own description. |
| `app/[locale]/programs/[slug]/page.tsx`, `[project]/page.tsx` under it | Existing program titles/summaries reused; production canonical, hreflang, and social metadata. |
| `components/site-json-ld.tsx` | WebSite (the site name Google shows in results) and Organization data. Native JSON-LD script with `<` escaped to prevent script injection. |
| `app/sitemap.ts` | In both languages: home and section pages, program details from `getPrograms`, chip-design projects from `projectList`, gallery albums from `data/gallery.json` (dated by the event's last day). |
| `app/robots.ts` | Allows public crawling and references the production sitemap. |
| `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` | Existing SSC otter artwork resized as file-based icons; replaces the Vercel triangle. |
| `scripts/generate-icons.mjs` | Reproducible icon conversion using `sharp`, already installed with Next.js. |
| `tests/locale-document.test.mjs` | Rendered routes, unique metadata, hreflang, album metadata, root redirect, JSON-LD, crawler policy, sitemap, icons, and 404 checks. |
| `eslint.config.mjs` | Excludes separate `.worktrees` checkouts and their generated files. |

The homepage already has one meaningful H1, organization names in real text,
descriptive action links, and decorative artwork with empty alt text. Existing
gallery photos have descriptive alt text. No homepage markup or styling changed.

Only `https://www.instagram.com/snu.ssc/` is verified by social links in the
existing footer/contact source. No GitHub or LinkedIn identity was inferred
from repository ownership. Organization JSON-LD uses the existing wordmark.

## Assets and maintenance

- **Still needed:** an approved **1200 × 630 px PNG** at `public/og-image.png`.
  Rebuild/deploy after adding it. The metadata helper checks for it at build
  time; until then it omits OG/Twitter image URLs and uses a summary card.
  No new sharing design or logo was invented.
- Favicons need no manual replacement. They reuse
  `public/images/brand/otter-hero-alpha.png`, trim transparent margins, and
  preserve proportions. ICO sizes: 16, 32, 48, 64, 256; PNG: 96 × 96;
  Apple icon: 180 × 180 with white background. Regenerate with
  `node scripts/generate-icons.mjs`.
- Optional: if a simpler official icon becomes available, use square (1:1)
  artwork at least 256 × 256. Replace `app/favicon.ico`, `app/icon.png`
  (96 × 96), and `app/apple-icon.png` (180 × 180). The detailed mascot is
  recognizable, but its lettering is naturally small in a 16 px tab.
- `app/sitemap.ts` uses the site-wide SEO revision date (`lastModified`).
  Advance it on substantive content changes, not every request/build;
  use per-entry dates if a content revision source is introduced later.
- New public sections need an entry in `publicSections`, metadata copy, and
  `generateMetadata` on their page. Program details and gallery albums come
  from existing data. `/server` (member portal) is `noindex` and stays out of
  the sitemap; it is not blocked in robots.txt so crawlers can see `noindex`.

## Findings and remaining limits

- Removed old Vercel metadata origins; fixed inherited members titles,
  repeated descriptions, absent canonicals, and generic social metadata.
- No production `noindex`, `nofollow`, or `Disallow: /` logic was found.
  Localhost URLs are only in development/testing instructions. Next.js
  intentionally keeps nonexistent routes non-indexable.
- Live checks on 2026-09-21: `/ko` and `/en` returned 200; non-www `/ko`
  returned 308 to `https://www.snussc.com/ko`. Existing redirect configuration
  was preserved. Live robots/sitemap returned 404 before these changes deploy.
- Program/news listing cards currently jump from H1 to H3. Those pages are
  outside the requested homepage heading check and were left unchanged;
  the homepage itself has no heading-level skip.
- Search Console registration and indexing requests are still manual.

## Verification and deployment

Run `npm run lint`, `node node_modules/typescript/bin/tsc --noEmit`, and
`npm run build`. Start the production server, set `SSC_TEST_BASE_URL` to its
local origin, then run `node --test tests/*.test.mjs`. Without that environment
variable the route test starts a dev server.

After deployment:

1. Verify the **Domain property `snussc.com`** in Google Search Console using DNS.
2. Submit **`https://www.snussc.com/sitemap.xml`** in the Sitemaps report.
3. Inspect **`https://www.snussc.com/ko`**, test the live URL, and request indexing.
4. Inspect **`https://www.snussc.com/en`**, test the live URL, and request indexing.
5. Confirm `/robots.txt`, `/sitemap.xml`, and `/favicon.ico` return 200 publicly.

References: [ownership verification](https://support.google.com/webmasters/answer/9008080),
[Sitemaps report](https://support.google.com/webmasters/answer/7451001),
[URL Inspection](https://support.google.com/webmasters/answer/9012289).
