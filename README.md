# FarmersWay AgriTech website

Static, single-page marketing site for **FarmersWay AgriTech** (fwagritech.com). No framework, no build step, no runtime dependencies.

## Structure

```
index.html                 page markup (no inline JS, no style="" attributes)
404.html                   not-found page
assets/css/site.css        all styles, including self-hosted @font-face rules
assets/js/site.js          all behaviour, loaded with defer
assets/img/                logos (WebP), favicon set, photos/ (WebP, 480/800/1200 px for srcset)
assets/fonts/              self-hosted WOFF2 (latin subsets) + OFL licences
robots.txt, sitemap.xml
.well-known/security.txt   RFC 9116 security contact
_headers                   security + cache headers (Cloudflare Pages syntax)
vercel.json                the same headers for Vercel (current host); kept in sync by check.mjs
.vercelignore              keeps repo tooling off the public site
scripts/serve.mjs          local preview server that applies _headers
scripts/check.mjs          acceptance checks (also run in CI)
```

## Run locally

Requires Node 18 or later. Nothing to install.

```sh
node scripts/serve.mjs          # http://127.0.0.1:8080/
node scripts/check.mjs          # static checks; exits 1 on failure
```

The preview server sends the headers from `_headers`, including the CSP, so any CSP violation appears in the browser console the same way it would in production. Opening `index.html` straight from disk (`file://`) won't work properly: asset paths are root-relative.

## Security

- **CSP** is strict: `'self'` only, no `'unsafe-inline'`. So:
  - never add `<script>` blocks, `style="..."` attributes or `onclick=` handlers. Put CSS in `site.css` and JS in `site.js`;
  - setting `element.style.*` from `site.js` is fine (CSSOM isn't blocked by CSP);
  - don't load anything from another origin (fonts, images, analytics, embeds) without a security review and a CSP change.
- No personal email addresses in public markup. Use company-domain addresses only.
- `security.txt` expires on 2027-12-20. Renew it before then.

## Content rules

- The brand name is **FarmersWay AgriTech**. "FWAgritech"/`fwagritech.com` is only the domain. `scripts/check.mjs` enforces this.
- Claims marked `TODO(client)` in `index.html` ("Since 2020" vs "Four years", "blue-chip", "Flour Mills") are waiting for client confirmation. Don't change them until they're confirmed.
- The portfolio photos are Unsplash stock images (Unsplash License), stored locally. Replace them with the client's own field photos when they arrive: export each at 480, 800 and 1200 px wide as WebP and keep the same file naming.

## Growth chart

The impact chart is hand-written SVG with two axes: farmers on the left (2.25 px per farmer) and hectares on the right (3 px per ha), sharing gridlines every 45 px. The scale lives in `data-*` attributes on `#growthChart`. `site.js` reads them to animate the bars, and `scripts/check.mjs` recomputes every label, bar and point from the data. If the data changes, update the `data-value`/`data-values` attributes, the point coordinates and the hidden table, then run the checks.

## Deploy

The site is currently deployed by Vercel's GitHub integration: every PR gets a preview, and **every merge to `main` deploys to production**. So merging needs the same approval as a production release. Vercel reads `vercel.json`. Cloudflare Pages, the planned host (KILA-49, Phase 4), reads `_headers`. Both files carry identical headers, and `scripts/check.mjs` fails if they drift apart. Changes to hosting or DNS need CEO/Board approval.
