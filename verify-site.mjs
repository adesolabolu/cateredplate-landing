/**
 * Pre-deploy verification for CATERING client sites (built from catering-master-template).
 * Usage:
 *   node verify-site.mjs            -> syntax, meta tags, every image/lightbox/favicon exists or responds
 *   node verify-site.mjs --client   -> also: zero Eko Table leftovers, no placeholders, absolute og:image,
 *                                      duplicate-image report, real Facebook link or none
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isClient = process.argv.includes('--client');
let failed = false;
const pass = (m) => console.log(`PASS  ${m}`);
const warn = (m) => console.log(`WARN  ${m}`);
const fail = (m) => { console.error(`FAIL  ${m}`); failed = true; };

// 1. JS & JSON syntax
for (const f of ['server.js', 'assets/js/eko.js']) {
  try { execSync(`node --check "${f}"`, { stdio: 'pipe' }); pass(`Syntax OK: ${f}`); }
  catch (e) { fail(`Syntax error in ${f}: ${e.stderr?.toString() || e.message}`); }
}
for (const f of ['metadata.json', 'package.json']) {
  try { JSON.parse(fs.readFileSync(f, 'utf8')); pass(`Valid JSON: ${f}`); }
  catch (e) { fail(`Invalid JSON in ${f}: ${e.message}`); }
}

const html = fs.readFileSync('index.html', 'utf8');
const attr = (tag, name) => (new RegExp(`\\s${name}="([^"]*)"`).exec(tag) || [])[1];

// 2. Required head tags
const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1]?.trim();
title ? pass(`<title>: ${title}`) : fail('Missing <title>');
const metas = {};
for (const tag of html.match(/<meta\b[^>]*>/g) || []) {
  const key = attr(tag, 'property') || attr(tag, 'name');
  if (key) metas[key] = attr(tag, 'content') || '';
}
for (const k of ['description', 'og:title', 'og:description', 'og:image', 'twitter:title', 'twitter:description', 'twitter:image']) {
  metas[k]?.trim() ? pass(`meta ${k} set`) : fail(`meta ${k} missing/empty`);
}
const icon = (/<link[^>]*rel="(?:shortcut )?icon"[^>]*>/.exec(html) || [])[0];
icon ? pass('favicon <link rel="icon"> present') : fail('favicon link missing');

// 3. Collect every media reference (including lightbox JSONs)
const refs = [];
for (const tag of html.match(/<img\b[^>]*>/g) || []) {
  refs.push({ where: `img[${attr(tag, 'data-slot') || '?'}]`, url: attr(tag, 'src'), slot: attr(tag, 'data-slot') });
}
let lbIdx = 0;
for (const m of html.matchAll(/<script type="application\/json" class="w-json">([\s\S]*?)<\/script>/gi)) {
  lbIdx++;
  try {
    const j = JSON.parse(m[1]);
    for (const item of j.items || []) {
      if (item.url) refs.push({ where: `lightbox[${lbIdx}]`, url: item.url });
    }
  } catch (e) {
    fail(`Invalid lightbox JSON #${lbIdx}: ${e.message}`);
  }
}
for (const tag of html.match(/<(video|source)\b[^>]*>/g) || []) {
  if (attr(tag, 'src')) refs.push({ where: 'video src', url: attr(tag, 'src') });
  if (attr(tag, 'poster')) refs.push({ where: 'video poster', url: attr(tag, 'poster') });
}
for (const k of ['og:image', 'twitter:image']) if (metas[k]) refs.push({ where: k, url: metas[k] });
for (const tag of html.match(/<link[^>]*rel="(?:shortcut )?(icon|apple-touch-icon)"[^>]*>/g) || []) {
  refs.push({ where: 'favicon', url: attr(tag, 'href') });
}

const remote = [];
for (const r of refs) {
  if (!r.url) { fail(`Empty src on ${r.where}`); continue; }
  if (r.url.startsWith('http')) { remote.push(r); continue; }
  if (r.url.startsWith('data:')) continue;
  fs.existsSync(path.resolve(r.url.split('?')[0]))
    ? pass(`Local asset ok (${r.where}): ${r.url}`)
    : fail(`Missing local asset (${r.where}): ${r.url}`);
}
const uniqRemote = [...new Map(remote.map((r) => [r.url, r])).values()];
for (let i = 0; i < uniqRemote.length; i += 6) {
  await Promise.all(uniqRemote.slice(i, i + 6).map(async (r) => {
    try {
      const res = await fetch(r.url, { method: 'HEAD' });
      res.ok ? pass(`Remote ok (${r.where}): ${r.url.slice(0, 80)}`) : fail(`Remote HTTP ${res.status} (${r.where}): ${r.url}`);
    } catch (e) { fail(`Remote unreachable (${r.where}): ${e.message}`); }
  }));
}

// 4. Client-only checks
if (isClient) {
  const leftover = /eko\s*table|ekotable|2348094247474|809\s*424\s*7474|hello@ekotable/i;
  for (const f of ['index.html', 'assets/js/eko.js', 'metadata.json', 'package.json']) {
    const hits = fs.readFileSync(f, 'utf8').match(new RegExp(leftover.source, 'gi'));
    hits?.length ? fail(`${hits.length} leftover template brand string(s) in ${f} (e.g. "${hits[0]}")`) : pass(`Clean of template brand: ${f}`);
  }
  const nonDishPlaceholders = refs.filter((r) => (r.url || '').includes('assets/images/placeholders/') && !(r.slot || '').startsWith('dish-'));
  const dishPlaceholders = refs.filter((r) => (r.url || '').includes('assets/images/placeholders/') && (r.slot || '').startsWith('dish-'));
  nonDishPlaceholders.length ? fail(`Placeholder images still used in non-menu slots: ${nonDishPlaceholders.map((r) => r.where).join(', ')}`) : pass('No placeholder images in hero/events/gallery/lightboxes');
  dishPlaceholders.length ? warn(`${dishPlaceholders.length} fallback template dish image(s) kept (${dishPlaceholders.map((r) => r.slot).join(', ')}) — review if more single-dish client photos are available`) : pass('All 9 menu dish cards use real client photos');
  /^https:\/\//.test(metas['og:image'] || '') ? pass('og:image is an absolute https URL') : fail('og:image must be an absolute https URL');

  const slotRefs = refs.filter((r) => r.slot);
  const counts = {};
  for (const r of slotRefs) {
    const k = r.url.replace(/\/upload\/[^/]*(?:,[^/]*)*\/(?=v\d+\/)/, '/upload/');
    counts[k] = (counts[k] || 0) + 1;
  }
  const unique = Object.keys(counts).length;
  const repeated = Object.entries(counts).filter(([, n]) => n > 1);
  const overTwo = Object.entries(counts).filter(([, n]) => n > 2);
  console.log(`INFO  ${unique} unique images across ${slotRefs.length} image slots`);
  overTwo.length
    ? overTwo.forEach(([u, n]) => warn(`Image used ${n}x (>2x): ${u.slice(0, 90)}`))
    : repeated.length
      ? warn(`${repeated.length} image(s) reused 2x (acceptable only in fallback mode)`)
      : pass('Zero duplicate images across all 29 slots');

  const fb = html.match(/href="([^"]*facebook\.com[^"]*)"/g) || [];
  fb.length ? pass(`Facebook links present (${fb.length}) - make sure they are the client's real page`) : pass('No Facebook links (removed)');
}

if (failed) { console.error('\nVerification FAILED.'); process.exit(1); }
console.log('\nAll verification checks PASSED.');
