import fs from 'node:fs';
import path from 'node:path';

export const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
export const exists = p => fs.existsSync(p);
export function writeText(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }
export function writeJson(p, o) { writeText(p, JSON.stringify(o, null, 2) + '\n'); }

// 英國時間（自動處理 GMT/BST）
export function ukParts(ms) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}:${p.second}` };
}
export const isoUtc = ms => new Date(ms).toISOString();
export function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }

// GET/POST JSON，重試 3 次
export async function httpJson(url, { method = 'GET', body, headers = {}, tries = 3, timeoutMs = 15000 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { method, body, headers: { 'user-agent': UA, accept: 'application/json', ...headers }, signal: AbortSignal.timeout(timeoutMs) });
      if (r.status === 429 || r.status >= 500) { last = new Error('HTTP ' + r.status); await sleep(1500 * (i + 1)); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
      return await r.json();
    } catch (e) { last = e; if (/HTTP 4\d\d/.test(e.message) && !/429/.test(e.message)) break; await sleep(1000 * (i + 1)); }
  }
  throw last;
}
