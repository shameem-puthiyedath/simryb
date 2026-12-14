#!/usr/bin/env node
// Google Search Console automation for simryb.com. No dependencies (Node 20+).
//
//   node gsc.mjs report   [out.md]   28-day performance report vs the previous 28 days
//   node gsc.mjs sitemap             submit https://simryb.com/sitemap.xml
//   node gsc.mjs inspect  [out.md]   index status of every URL in sitemap.xml
//
// Environment:
//   GSC_KEY   service-account JSON key (the whole file content)
//   GSC_SITE  optional property, e.g. sc-domain:simryb.com or https://simryb.com/
//             (found automatically when left empty)
//
// The repository is public, so Actions logs are public: this script prints only
// counts to the log and writes the data itself to the output file.

import { createSign } from 'node:crypto';
import { readFileSync, writeFileSync as wfs, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DOMAIN = 'simryb.com';
const SITEMAP = `https://${DOMAIN}/sitemap.xml`;
const writeFileSync = (f, d) => { mkdirSync(dirname(f), { recursive: true }); wfs(f, d); };
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// ---------- auth ----------
const b64u = (s) => Buffer.from(s).toString('base64url');
export async function token(key) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }));
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(key.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Google sign-in failed (${r.status}): ${j.error_description || j.error}`);
  return j.access_token;
}

let TOKEN;
async function api(method, url, body) {
  const r = await fetch(url, {
    method, headers: { authorization: `Bearer ${TOKEN}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text; try { msg = JSON.parse(text).error.message; } catch {}
    throw new Error(`${method} ${url.replace(/\?.*/, '')} → ${r.status}: ${msg}`);
  }
  return text ? JSON.parse(text) : {};
}
const WM = 'https://www.googleapis.com/webmasters/v3';
const SC = 'https://searchconsole.googleapis.com/v1';
const enc = encodeURIComponent;

async function findSite() {
  if (process.env.GSC_SITE) return process.env.GSC_SITE;
  const { siteEntry = [] } = await api('GET', `${WM}/sites`);
  const mine = siteEntry.filter((s) => s.siteUrl.includes(DOMAIN) && s.permissionLevel !== 'siteUnverifiedUser');
  const pick = mine.find((s) => s.siteUrl.startsWith('sc-domain:')) || mine.find((s) => s.siteUrl.startsWith('https://')) || mine[0];
  if (!pick) throw new Error(`The service account cannot see ${DOMAIN}. Add its e-mail address in Search Console → Settings → Users and permissions.`);
  return pick.siteUrl;
}

// ---------- report ----------
const day = (d) => d.toISOString().slice(0, 10);
export function periods(today = new Date()) {
  const end = new Date(today); end.setUTCDate(end.getUTCDate() - 3); // data lags 2–3 days
  const start = new Date(end); start.setUTCDate(start.getUTCDate() - 27);
  const pEnd = new Date(start); pEnd.setUTCDate(pEnd.getUTCDate() - 1);
  const pStart = new Date(pEnd); pStart.setUTCDate(pStart.getUTCDate() - 27);
  return { cur: [day(start), day(end)], prev: [day(pStart), day(pEnd)] };
}

async function query(site, [startDate, endDate], dimensions) {
  const { rows = [] } = await api('POST', `${WM}/sites/${enc(site)}/searchAnalytics/query`,
    { startDate, endDate, dimensions, rowLimit: 5000, dataState: 'final' });
  return rows;
}

const pct = (x) => (x * 100).toFixed(1) + '%';
const pos = (x) => x.toFixed(1);
const path = (u) => u.replace(/^https?:\/\/(www\.)?simryb\.com/, '') || '/';
const sign = (n, d = 0) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toFixed(d);
const cell = (s) => String(s).replace(/\|/g, '\\|');
function table(head, rows) {
  if (!rows.length) return '_None._\n';
  return `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n` + rows.map((r) => `| ${r.map(cell).join(' | ')} |`).join('\n') + '\n';
}
function totals(rows) {
  const c = rows.reduce((a, r) => a + r.clicks, 0), i = rows.reduce((a, r) => a + r.impressions, 0);
  const p = i ? rows.reduce((a, r) => a + r.position * r.impressions, 0) / i : 0;
  return { clicks: c, impressions: i, ctr: i ? c / i : 0, position: p };
}

export function buildReport({ site, per, cur, prev, curPages, prevPages, curDays, prevDays }) {
  const pm = new Map(prev.map((r) => [r.keys[0], r]));
  const pp = new Map(prevPages.map((r) => [r.keys[0], r]));
  const T = totals(curDays), P = totals(prevDays);
  let md = `# Search Console report: ${DOMAIN}\n\nProperty \`${site}\`. Last 28 days **${per.cur[0]} to ${per.cur[1]}**, compared with ${per.prev[0]} to ${per.prev[1]}.\n\n`;
  md += table(['', 'Last 28 days', 'Previous 28 days', 'Change'], [
    ['Clicks', T.clicks, P.clicks, sign(T.clicks - P.clicks)],
    ['Impressions', T.impressions, P.impressions, sign(T.impressions - P.impressions)],
    ['CTR', pct(T.ctr), pct(P.ctr), sign((T.ctr - P.ctr) * 100, 1) + ' pts'],
    ['Average position', pos(T.position), pos(P.position), sign(P.position - T.position, 1) + (T.position <= P.position ? ' (better)' : ' (worse)')],
  ]);
  md += `\n_Query rows leave out anonymised searches, so query totals can be lower than the site totals above._\n`;

  md += `\n## Pages\n\n` + table(['Page', 'Clicks', 'Δ', 'Impressions', 'Δ', 'CTR', 'Position'],
    curPages.slice().sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 25).map((r) => {
      const o = pp.get(r.keys[0]) || { clicks: 0, impressions: 0 };
      return [path(r.keys[0]), r.clicks, sign(r.clicks - o.clicks), r.impressions, sign(r.impressions - o.impressions), pct(r.ctr), pos(r.position)];
    }));

  md += `\n## Top queries\n\n` + table(['Query', 'Clicks', 'Impressions', 'Δ impr.', 'CTR', 'Position', 'Δ position'],
    cur.slice().sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 30).map((r) => {
      const o = pm.get(r.keys[0]);
      return [r.keys[0], r.clicks, r.impressions, sign(r.impressions - (o?.impressions || 0)), pct(r.ctr), pos(r.position), o ? sign(o.position - r.position, 1) : 'new'];
    }));

  const rising = cur.filter((r) => r.impressions >= 10).map((r) => ({ r, d: r.impressions - (pm.get(r.keys[0])?.impressions || 0) }))
    .filter((x) => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 15);
  md += `\n## Rising queries\n\nMost new impressions compared with the previous 28 days.\n\n` + table(['Query', 'Impressions', 'Δ', 'Position'],
    rising.map(({ r, d }) => [r.keys[0], r.impressions, sign(d), pos(r.position)]));

  const falling = prev.filter((o) => o.impressions >= 10).map((o) => {
    const r = cur.find((c) => c.keys[0] === o.keys[0]);
    return { q: o.keys[0], o, r, d: (r?.impressions || 0) - o.impressions };
  }).filter((x) => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 10);
  md += `\n## Falling queries\n\n` + table(['Query', 'Impressions', 'Δ', 'Position now', 'Position before'],
    falling.map(({ q, o, r, d }) => [q, r?.impressions || 0, sign(d), r ? pos(r.position) : '—', pos(o.position)]));

  const opp = cur.filter((r) => r.impressions >= 30 && r.position <= 20 && r.ctr < 0.03)
    .sort((a, b) => b.impressions - a.impressions).slice(0, 15);
  md += `\n## Title and description opportunities\n\nSeen often on pages 1–2 of Google but rarely clicked (CTR under 3%). A clearer \`<title>\` or meta description that matches the search usually helps.\n\n` +
    table(['Query', 'Impressions', 'CTR', 'Position'], opp.map((r) => [r.keys[0], r.impressions, pct(r.ctr), pos(r.position)]));

  const near = cur.filter((r) => r.position > 10 && r.position <= 20 && r.impressions >= 10)
    .sort((a, b) => b.impressions - a.impressions).slice(0, 15);
  md += `\n## Almost on page 1\n\nAverage position 11–20. More depth on the topic, or a link from a related lesson, can lift these.\n\n` +
    table(['Query', 'Impressions', 'Position'], near.map((r) => [r.keys[0], r.impressions, pos(r.position)]));
  return md;
}

async function report(out) {
  const site = await findSite();
  const per = periods();
  const [cur, prev, curPages, prevPages, curDays, prevDays] = await Promise.all([
    query(site, per.cur, ['query']), query(site, per.prev, ['query']),
    query(site, per.cur, ['page']), query(site, per.prev, ['page']), query(site, per.cur, ['date']), query(site, per.prev, ['date']),
  ]);
  writeFileSync(out, buildReport({ site, per, cur, prev, curPages, prevPages, curDays, prevDays }));
  console.log(`Report written to ${out}: ${cur.length} queries, ${curPages.length} pages.`);
}

// ---------- sitemap ----------
async function sitemap() {
  const site = await findSite();
  await api('PUT', `${WM}/sites/${enc(site)}/sitemaps/${enc(SITEMAP)}`);
  const s = await api('GET', `${WM}/sites/${enc(site)}/sitemaps/${enc(SITEMAP)}`);
  console.log(`Sitemap submitted. Last read by Google: ${s.lastDownloaded || 'not yet'}; errors ${s.errors || 0}, warnings ${s.warnings || 0}.`);
}

// ---------- inspect ----------
export const sitemapUrls = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
async function inspect(out) {
  const site = await findSite();
  const urls = sitemapUrls(readFileSync(join(ROOT, 'sitemap.xml'), 'utf8'));
  const rows = [];
  for (const u of urls) {
    try {
      const { inspectionResult: r = {} } = await api('POST', `${SC}/urlInspection/index:inspect`, { inspectionUrl: u, siteUrl: site });
      const ix = r.indexStatusResult || {};
      rows.push({ u, ok: ix.verdict === 'PASS', v: [path(u), ix.verdict || '—', ix.coverageState || '—', (ix.lastCrawlTime || '').slice(0, 10) || 'never', ix.googleCanonical ? (ix.googleCanonical === u ? 'same' : path(ix.googleCanonical)) : '—'] });
    } catch (e) { rows.push({ u, ok: false, v: [path(u), 'ERROR', e.message, '', ''] }); }
  }
  const md = `# Index status: ${DOMAIN}\n\nEvery URL in sitemap.xml, checked ${day(new Date())}. Pages not indexed yet: open URL Inspection in Search Console and click **Request indexing** (there is no API for that button).\n\n` +
    table(['Page', 'Verdict', 'Coverage', 'Last crawl', 'Google canonical'], rows.map((r) => r.v));
  writeFileSync(out, md);
  console.log(`Index status written to ${out}: ${rows.filter((r) => r.ok).length} of ${rows.length} pages indexed.`);
}

// ---------- main ----------
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, out] = process.argv.slice(2);
  const run = { report: () => report(out || 'search-report.md'), sitemap, inspect: () => inspect(out || 'index-status.md') }[cmd];
  if (!run) { console.error('Usage: node gsc.mjs report|sitemap|inspect [out.md]'); process.exit(2); }
  if (!process.env.GSC_KEY) { console.error('GSC_KEY is not set: add the service-account key as a repository secret named GSC_KEY.'); process.exit(1); }
  try { TOKEN = await token(JSON.parse(process.env.GSC_KEY)); await run(); }
  catch (e) { console.error(e.message); process.exit(1); }
}
