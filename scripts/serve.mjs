#!/usr/bin/env node
// Local preview server. Zero dependencies. Applies the rules in /_headers (Cloudflare Pages
// syntax, exact paths and trailing-* prefixes only) so CSP violations show up locally.
// Usage: node scripts/serve.mjs [port]   (binds to 127.0.0.1 only)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 8080);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};
// Files that the host never serves publicly.
const PRIVATE = [/^\/_headers$/, /^\/scripts\//, /^\/\.git/, /^\/README\.md$/, /^\/node_modules\//, /^\/\.github\//];

function parseHeaders(text) {
  const rules = []; let cur = null;
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) { cur = { pattern: raw.trim(), headers: [] }; rules.push(cur); continue; }
    const i = raw.indexOf(':'); if (cur && i > 0) cur.headers.push([raw.slice(0, i).trim(), raw.slice(i + 1).trim()]);
  }
  return rules;
}
const matches = (pattern, path) => pattern.endsWith('*') ? path.startsWith(pattern.slice(0, -1)) : pattern === path;

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rules = parseHeaders(await readFile(join(ROOT, '_headers'), 'utf8'));
  for (const r of rules) if (matches(r.pattern, path)) for (const [k, v] of r.headers) res.setHeader(k, v);
  if (path.endsWith('/')) path += 'index.html';
  let file = normalize(join(ROOT, path)); let status = 200;
  if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep) || PRIVATE.some((re) => re.test(path))) { file = join(ROOT, '404.html'); status = 404; }
  try { if (!(await stat(file)).isFile()) throw 0; } catch { file = join(ROOT, '404.html'); status = 404; }
  if (status === 404) res.removeHeader('Cache-Control');
  res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
  res.writeHead(status); res.end(await readFile(file));
}).listen(PORT, '127.0.0.1', () => console.log(`Preview: http://127.0.0.1:${PORT}/`));
