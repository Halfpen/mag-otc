import { httpJson, sleep } from './util.mjs';

// Steve 規則：價格 = 包含 Notion 發文時間嗰支 5 分鐘 K 線嘅收市價
export function candleFor(createdIso) {
  const t = Date.parse(createdIso);
  const open = Math.floor(t / 300000) * 300000;
  return { openMs: open, closeMs: open + 300000 };
}

// 同 admin fmtPrice 一樣
export function fmtPrice(p, src) {
  if (p === null || p === undefined || isNaN(p)) return null;
  if (src === 'YAHOO_KRW') { const v = p / 1000; return (v === Math.floor(v) ? v.toFixed(0) : v.toFixed(1)) + 'k'; }
  if (p > 0 && p < 0.0001) return p.toFixed(9);
  if (p > 0 && p < 0.01) return p.toPrecision(3);
  return parseFloat(p.toPrecision(6)).toString();
}
// 同 admin commitPrices 寫 data.json 嘅數值一樣
export function displayToNumber(val) {
  if (!val || val === '---') return null;
  const num = val.endsWith('k') ? parseFloat(val) * 1000 : parseFloat(val.replace(/[^\d.]/g, ''));
  return (!isNaN(num) && num > 0) ? num : null;
}

async function binance(sym, open) {
  const d = await httpJson(`https://api.binance.com/api/v3/klines?symbol=${sym}&interval=5m&startTime=${open}&endTime=${open + 299999}&limit=1`);
  if (d && d[0] && +d[0][0] === open) return { price: parseFloat(d[0][4]), mode: 'exact' };
  return { price: null, mode: 'no_candle' };
}
async function bybit(cat, sym, open) {
  const d = await httpJson(`https://api.bybit.com/v5/market/kline?category=${cat}&symbol=${sym}&interval=5&start=${open}&end=${open + 299999}&limit=1`);
  if (d.retCode !== 0) return { price: null, mode: 'error', note: d.retMsg };
  const k = d.result && d.result.list && d.result.list[0];
  if (k && +k[0] === open) return { price: parseFloat(k[4]), mode: 'exact' };
  return { price: null, mode: 'no_candle' };
}
// Yahoo 會間中 429：輪流用 query1/query2、短 UA、最多 6 次（逐次加長等待）
async function yahooGet(pathQ) {
  let last;
  for (let i = 0; i < 6; i++) {
    const host = i % 2 ? 'query2' : 'query1';
    try {
      const r = await fetch('https://' + host + '.finance.yahoo.com' + pathQ, { headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      if (r.ok) return await r.json();
      last = new Error('HTTP ' + r.status);
    } catch (e) { last = e; }
    await sleep(2000 * (i + 1));
  }
  throw last;
}
// Yahoo：先搵同一支 5m K 線；市場休市就用之前最後一支（標 last_before）；再唔得用 regularMarketPrice（標 live）
async function yahoo(sym, open) {
  const p1 = Math.floor(open / 1000) - 4 * 86400, p2 = Math.floor(open / 1000) + 300;
  const d = await yahooGet(`/v8/finance/chart/${encodeURIComponent(sym)}?interval=5m&period1=${p1}&period2=${p2}`);
  const res = d && d.chart && d.chart.result && d.chart.result[0];
  if (!res) return { price: null, mode: 'error' };
  const ts = res.timestamp || [], cl = (res.indicators && res.indicators.quote && res.indicators.quote[0] && res.indicators.quote[0].close) || [];
  const o = open / 1000;
  for (let i = 0; i < ts.length; i++) if (ts[i] === o && cl[i] != null) return { price: cl[i], mode: 'exact' };
  for (let i = ts.length - 1; i >= 0; i--) if (ts[i] < o && cl[i] != null) return { price: cl[i], mode: 'last_before', candle_utc: new Date(ts[i] * 1000).toISOString() };
  const live = res.meta && res.meta.regularMarketPrice;
  return live ? { price: live, mode: 'live' } : { price: null, mode: 'no_candle' };
}

export async function waitForCandle(closeMs, bufferMs, maxWaitMs, log = () => {}) {
  const due = closeMs + bufferMs, wait = due - Date.now();
  if (wait <= 0) return 0;
  if (wait > maxWaitMs) throw new Error('K 線仲未收市，要等 ' + Math.round(wait / 1000) + ' 秒，超過上限');
  log('等 5 分鐘 K 線收市：' + Math.round(wait / 1000) + ' 秒');
  await sleep(wait);
  return wait;
}

export async function fetchPrices(assets, createdIso) {
  const { openMs, closeMs } = candleFor(createdIso);
  const out = {};
  for (const a of assets) {
    const r = { source: a.source, symbol: a.symbol, candle_open_utc: new Date(openMs).toISOString(), display: '', value: null, mode: '' };
    try {
      let x = null;
      if (a.source === 'CN') { r.display = '---'; r.mode = 'not_applicable'; }
      else if (a.source === 'EMPTY' || !a.symbol) { r.mode = 'not_applicable'; }
      else if (a.source === 'BINANCE') x = await binance(a.symbol, openMs);
      else if (a.source === 'BYBIT') x = await bybit('spot', a.symbol, openMs);
      else if (a.source === 'BYBIT_LINEAR') x = await bybit('linear', a.symbol, openMs);
      else if (a.source === 'YAHOO' || a.source === 'YAHOO_KRW') x = await yahoo(a.symbol, openMs);
      else r.mode = 'unsupported_source';
      if (x) { Object.assign(r, { mode: x.mode, note: x.note, candle_utc: x.candle_utc }); const f = fmtPrice(x.price, a.source); if (f) { r.display = f; r.value = displayToNumber(f); } }
    } catch (e) { r.mode = 'error'; r.note = String(e.message || e).slice(0, 200); }
    out[a.ck] = r;
    await sleep(120);
  }
  return { openMs, closeMs, prices: out };
}
