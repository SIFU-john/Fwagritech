#!/usr/bin/env node
// Static checks for the Phase 1 acceptance criteria. Zero dependencies; exits 1 on failure.
// Usage: node scripts/check.mjs
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFile(join(ROOT, p), 'utf8');
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failed++; };

const pages = ['index.html', '404.html'];
const html = Object.fromEntries(await Promise.all(pages.map(async (p) => [p, await read(p)])));
const css = await read('assets/css/site.css');
const js = await read('assets/js/site.js');
const headers = await read('_headers');
const all = [...Object.values(html), css, js].join('\n');

// 1. Size budget
const indexBytes = Buffer.byteLength(html['index.html']);
ok(indexBytes < 40 * 1024, `index.html is ${(indexBytes / 1024).toFixed(1)} KB (< 40 KB)`);

// 2. CSP readiness: no inline script, inline style blocks, style="" attributes or on* handlers
for (const [p, s] of Object.entries(html)) {
  ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(s), `${p}: no inline <script>`);
  ok(!/<style[\s>]/i.test(s), `${p}: no <style> blocks`);
  ok(!/\sstyle\s*=/i.test(s), `${p}: no style="" attributes`);
  ok(!/\son[a-z]+\s*=/i.test(s), `${p}: no inline event handlers`);
  ok(!/base64,/.test(s), `${p}: no base64 data URIs`);
}
ok(/<script src="\/assets\/js\/site\.js" defer><\/script>/.test(html['index.html']), 'site.js is loaded with defer');

// 3. No third-party resources. Only link targets (<a href>) and the sitemap may name other origins.
const stripAnchors = (s) => s.replace(/<a\b[^>]*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
const external = [...stripAnchors(all).matchAll(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"')]*/gi)]
  .map((m) => m[0]).filter((u) => !u.startsWith('http://www.w3.org/'));
ok(external.length === 0, `no third-party resource URLs${external.length ? ': ' + external.join(', ') : ''}`);

// 4. Privacy and brand
ok(!/farmersway2020|gmail\.com/i.test(all), 'no personal Gmail address');
const brandVariants = [...all.matchAll(/farmers\s*-?\s*way\s*-?\s*agri\s*-?\s*tech/gi)].map((m) => m[0]);
ok(brandVariants.length > 0 && brandVariants.every((b) => b === 'FarmersWay AgriTech'),
  `only full brand form is "FarmersWay AgriTech" (${brandVariants.length} uses${brandVariants.some((b) => b !== 'FarmersWay AgriTech') ? '; bad: ' + [...new Set(brandVariants.filter((b) => b !== 'FarmersWay AgriTech'))].join(', ') : ''})`);
const shortForms = [...html['index.html'].replace(/<!--[\s\S]*?-->/g, '').matchAll(/FWAgritech/g)];
ok(shortForms.length === 0, `"FWAgritech" not used as a brand name in visible markup (domain fwagritech.com is fine)`);
ok(!/Kelloggs/.test(all), `"Kellogg's" spelled correctly`);

// 5. Growth chart geometry recomputed from the data
const svg = html['index.html'].match(/<svg id="growthChart"[\s\S]*?<\/svg>/)[0];
const num = (re) => Number(svg.match(re)[1]);
const base = num(/data-baseline="([\d.]+)"/), top = num(/data-top="([\d.]+)"/);
const pxF = num(/data-px-per-farmer="([\d.]+)"/), pxH = num(/data-px-per-hectare="([\d.]+)"/);
const labels = (cls) => [...svg.match(new RegExp(`<g class="${cls}"[\\s\\S]*?</g>`))[0].matchAll(/<text[^>]*y="([\d.]+)"[^>]*>([\d.]+)<\/text>/g)].map((m) => [Number(m[1]), Number(m[2])]);
const grid = [...svg.match(/<g class="ggrid"[\s\S]*?<\/g>/)[0].matchAll(/y1="([\d.]+)"/g)].map((m) => Number(m[1])).sort((a, b) => a - b);
const LABEL_OFFSET = 4; // text baseline sits 4 px below its gridline
for (const [cls, px, unit] of [['gaxis-left', pxF, 'farmers'], ['gaxis-right', pxH, 'ha']]) {
  for (const [y, v] of labels(cls)) {
    const expected = base - v * px;
    ok(Math.abs(y - LABEL_OFFSET - expected) < 0.01 && grid.includes(expected), `axis label ${v} ${unit} at gridline y=${expected}`);
  }
  const maxLabel = Math.max(...labels(cls).map(([, v]) => v));
  ok(Math.abs(base - maxLabel * px - top) < 0.01, `${unit} axis top (${maxLabel}) maps to plot top y=${top}`);
}
const farmers = [...svg.matchAll(/<rect[^>]*data-value="([\d.]+)"/g)].map((m) => Number(m[1]));
const hectares = svg.match(/class="gline"[^>]*data-values="([\d.,]+)"/)[1].split(',').map(Number);
ok(JSON.stringify(farmers) === '[20,30,75]', `bar data is 20/30/75 farmers`);
ok(JSON.stringify(hectares) === '[10,15,35]', `line data is 10/15/35 ha`);
const pts = svg.match(/class="gline" points="([^"]+)"/)[1].trim().split(/\s+/).map((p) => p.split(',').map(Number));
const dots = [...svg.match(/<g class="gdot"[\s\S]*?<\/g>/)[0].matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
const bars = [...svg.matchAll(/<rect x="([\d.]+)"\s+y="[\d.]+" width="([\d.]+)"/g)].map((m) => Number(m[1]) + Number(m[2]) / 2);
hectares.forEach((h, i) => {
  const y = base - h * pxH;
  ok(pts[i][1] === y && dots[i][1] === y, `${h} ha plotted at y=${y} (line and dot)`);
  ok(pts[i][0] === bars[i] && dots[i][0] === bars[i], `${h} ha point centred on its year's bar (x=${bars[i]})`);
});
farmers.forEach((f) => ok(base - f * pxF >= top, `${f} farmers bar (h=${f * pxF}) fits within plot`));
ok(/data-px-per-farmer/.test(svg) && /dataset\.pxPerFarmer/.test(js), 'site.js reads bar scale from the SVG (single source of truth)');
ok(/<title id="growthChartTitle">/.test(svg) && /<desc id="growthChartDesc">/.test(svg), 'chart has <title> and <desc>');
ok(/<div class="visually-hidden">\s*<table>[\s\S]*2026[\s\S]*75[\s\S]*35 ha/.test(html['index.html']), 'chart has a visually hidden data table');

// 6. Scroll listener is passive
ok(/addEventListener\('scroll',[^;]*\{passive:true\}\)/.test(js), 'scroll listener is passive');

// 7. Headers
for (const h of ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options: nosniff', 'Referrer-Policy: strict-origin-when-cross-origin', 'Permissions-Policy: camera=(), microphone=(), geolocation=()', 'Cross-Origin-Opener-Policy: same-origin'])
  ok(headers.includes(h), `_headers sets ${h.split(':')[0]}`);
ok(!/unsafe-inline|unsafe-eval/.test(headers), 'CSP has no unsafe-inline / unsafe-eval');
// The site currently deploys on Vercel (vercel.json); _headers is for Cloudflare Pages. Both must match.
const vercel = JSON.parse(await read('vercel.json'));
const vAll = Object.fromEntries(vercel.headers.find((r) => r.source === '/(.*)').headers.map((h) => [h.key, h.value]));
const cfAll = Object.fromEntries(headers.split(/\n(?=\S)/).find((b) => b.startsWith('/*')).split('\n').slice(1)
  .filter((l) => /^\s+\S/.test(l)).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
ok(JSON.stringify(Object.entries(vAll).sort()) === JSON.stringify(Object.entries(cfAll).sort()), 'vercel.json and _headers send identical security headers');

// 8. Every local asset referenced exists
const refs = new Set([...all.matchAll(/(?:src|href|srcset)="([^"]+)"|url\(([^)]+)\)/g)]
  .flatMap((m) => (m[1] || m[2]).split(',').map((s) => s.trim().split(/\s+/)[0].replace(/^['"]|['"]$/g, '')))
  .filter((u) => u.startsWith('/') && !u.startsWith('//')).map((u) => u.split('#')[0]).filter((u) => u && u !== '/'));
const exists = async (p) => { try { await readFile(join(ROOT, p)); return true; } catch { return false; } };
for (const r of refs) ok(await exists(r), `asset exists: ${r}`);
for (const f of ['404.html', 'robots.txt', 'sitemap.xml', '.well-known/security.txt', '_headers']) ok(await exists(f), `${f} present`);
const sec = await read('.well-known/security.txt');
const expires = new Date(sec.match(/^Expires: (.+)$/m)[1]);
ok(expires > new Date() && expires - new Date() < 366 * 864e5, `security.txt Expires is in the future and within a year (${expires.toISOString().slice(0, 10)})`);

// 9. Fonts: self-hosted WOFF2, swap, preload of the hero font
ok((css.match(/font-display:swap/g) || []).length === 3, '3 @font-face rules, all font-display:swap');
ok(/rel="preload" href="\/assets\/fonts\/fraunces[^"]*\.woff2" as="font" type="font\/woff2" crossorigin/.test(html['index.html']), 'hero font (Fraunces) preloaded');
const fonts = (await readdir(join(ROOT, 'assets/fonts'))).filter((f) => f.endsWith('.woff2'));
ok(fonts.length === 3, `3 WOFF2 files: ${fonts.join(', ')}`);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
