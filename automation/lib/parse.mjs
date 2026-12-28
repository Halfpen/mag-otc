// mag_admin.html 解析器嘅移植（groupLines / findCk / extractPeriod / parseFields / parseLiq）
// 輸出 automation/SCHEMA.md 定義嘅 JSON。

export function findCk(line, nameToCk) {
  const upper = line.toUpperCase();
  for (const n of Object.keys(nameToCk).sort((a, b) => b.length - a.length))
    if (upper.includes(n.toUpperCase())) return nameToCk[n];
  return null;
}

const PERIOD_RES = [/([进進退]).*?场[期]?\s*第?\s*(\d+)\s*([天月])/, /([進退])場[期]?D(\d+)/];
export function extractPeriodParts(text) {
  const m = text.match(PERIOD_RES[0]) || text.match(PERIOD_RES[1]);
  if (!m) return null;
  return { period_type: (m[1] === '进' || m[1] === '進') ? '進場期' : '退場期', day: +m[2], period_unit: m[3] || '天' };
}
export const periodString = (t, d) => t + 'D' + d;

export function missingFields(f) {
  const m = [];
  if (f.mag === null || f.mag === undefined) m.push('mag');
  if (f.brk === null || f.brk === undefined) m.push('brk');
  if (!f.period_type) m.push('period_type');
  if (f.day === null || f.day === undefined) m.push('day');
  return m;
}

export function parseFields(text) {
  const mm = text.match(/场外指数\s*(\d+)/) || text.match(/場外指數\s*(\d+)/) || text.match(/场外指\s*(\d+)/) || text.match(/場外指\s*(\d+)/);
  const bm = text.match(/爆破指[数數]?\s*[:：]?\s*(-?\d+)/);
  const p = extractPeriodParts(text);
  return { mag: mm ? +mm[1] : null, brk: bm ? +bm[1] : null, ...(p || { period_type: null, day: null, period_unit: null }) };
}

export function groupLines(rawLines, nameToCk) {
  const MAG = /[场場]外指[数數]?\s*\d+/;
  const groups = [];
  let cur = null, pending = '';
  for (const line of rawLines) {
    const ck = findCk(line, nameToCk), isMag = MAG.test(line);
    if (ck) { cur = { ck, lines: [line], hasMag: isMag }; groups.push(cur); pending = ''; continue; }
    if (isMag && (!cur || cur.hasMag)) {
      const name = (line.split(/[场場]外/)[0].trim() || pending).replace(/[：:，,\s]+$/, '');
      cur = { ck: null, lines: [line], hasMag: true, name }; groups.push(cur); pending = ''; continue;
    }
    if (cur) { cur.lines.push(line); if (isMag) cur.hasMag = true; }
    if (!isMag) pending = line;
  }
  return groups;
}

const DATA_LINE = /[场場]外指|爆破指|[进進退].{0,6}[场場]|逼近/;
function dataLines(lines) {          // source_text：由第一行到最後一行數據行
  let last = 0;
  lines.forEach((l, i) => { if (DATA_LINE.test(l)) last = i; });
  return lines.slice(0, last + 1);
}

const LIQ_NAME = { '比特币': 'BTC', '比特幣': 'BTC', '大饼': 'BTC', '以太坊': 'ETH', '以太': 'ETH', '姨太': 'ETH' };
function liqNum(numStr, unit) {
  let v = parseFloat(numStr.replace(/[－−–—]/g, '-').replace(/＋/g, '+').replace(/\s+/g, ''));
  if (isNaN(v)) return null;
  if (/[万萬]/.test(unit || '')) v = v / 10000;
  return Math.round(v * 1e6) / 1e6;
}
export function parseLiq(raw) {
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
  const NUM = '([+\\-－−–—＋]?\\s*\\d+(?:\\.\\d+)?)\\s*([亿億万萬]?)';
  const reCoin = new RegExp('^([A-Za-z\\u4e00-\\u9fa5]+?)\\s*[场場][内內][资資]金\\s*' + NUM);
  const reNet = new RegExp('[净淨][资資]金\\s*' + NUM);
  const out = { coins: {}, net: null, inner: '', outer: '', dir: '', raw: [] };
  for (const line of lines) {
    let hit = false, m;
    if (/流[动動]性概[况況]|日[内內]短[线線]/.test(line) && line.length < 30) hit = true;
    if ((m = line.match(reCoin))) {
      const nm = LIQ_NAME[m[1]] || m[1].toUpperCase(), v = liqNum(m[2], m[3]);
      if (v !== null) { out.coins[nm] = v; hit = true; }
    } else if (/流[动動]性/.test(line) && (m = line.match(reNet))) {
      const v = liqNum(m[1], m[2]); if (v !== null) { out.net = v; hit = true; }
    }
    if (!/[场場]外指/.test(line)) {
      if ((m = line.match(/[场場][内內]\s*(流入|流出)/))) { out.inner = m[1]; hit = true; }
      if ((m = line.match(/[场場]外\s*(流入|流出)/))) { out.outer = m[1]; hit = true; }
      if ((m = line.match(/[资資]金方向\s*(相同|相反)/))) { out.dir = m[1]; hit = true; }
    }
    if (hit) out.raw.push(line);
  }
  if (!Object.keys(out.coins).length && out.net === null) return null;
  return out;
}

export function parseRegex(rawText, meta, reg) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const groups = groupLines(lines, reg.nameToCk);
  const found = new Map(), incomplete = new Map(), unknown_items = [], hints = [], parse_warnings = [];
  for (const g of groups) {
    const text = g.lines.join(' ');
    for (const l of g.lines) if (/上一[个個]爆破[关關][键鍵]点|上一[个個]爆破[关關][键鍵]點/.test(l)) hints.push({ ck: g.ck, source_text: l });
    const f = parseFields(text);
    const complete = f.mag !== null && f.brk !== null && f.period_type;
    const src = dataLines(g.lines).join('\n');
    if (!g.ck) {
      unknown_items.push({ name: g.name || '', source_text: src, mag: f.mag, brk: f.brk, period_type: f.period_type, day: f.day, period_unit: f.period_unit, reason: '名稱唔喺資產名單' });
      continue;
    }
    if (found.has(g.ck)) { if (complete) parse_warnings.push({ type: 'duplicate', ck: g.ck, source_text: src }); continue; }
    if (!complete) {
      // 已知標的但數據唔齊（例如「场外进场期第天」冇日數、缺 mag／brk）：記低，交 reconcile 判斷係咪兩邊都認為唔齊
      // 「进场期第天」：期別寫咗但冇日數，period_type 仍然讀得到
      const pt = f.period_type || (/[进進]场|[进進]場/.test(text) ? '進場期' : (/退场|退場/.test(text) ? '退場期' : null));
      const ff = { ...f, period_type: pt };
      if (!incomplete.has(g.ck)) incomplete.set(g.ck, {
        ck: g.ck, raw_name: (g.lines[0].split(/[场場]外/)[0] || '').trim(),
        mag: f.mag, brk: f.brk, period_type: pt, day: f.day, period_unit: f.period_unit,
        zj: /逼近/.test(text), source_text: src, missing: missingFields(ff),
      });
      continue;
    }
    if (complete) found.set(g.ck, {
      ck: g.ck, raw_name: (g.lines[0].split(/[场場]外/)[0] || '').trim(),
      mag: f.mag, brk: f.brk, period_type: f.period_type, day: f.day, period_unit: f.period_unit,
      zj: /逼近/.test(text), source_text: src,
    });
  }
  let liquidity = null;
  try { liquidity = parseLiq(rawText); } catch (e) { parse_warnings.push({ type: 'liquidity_error', message: e.message }); }
  const assets = reg.assets.map(a => found.get(a.ck)).filter(Boolean);
  const incomplete_assets = reg.assets.map(a => incomplete.get(a.ck)).filter(a => a && !found.has(a.ck));
  return {
    schema_version: 1, producer: 'regex',
    post: { notion_url: meta.notion_url, page_id: meta.page_id, title: meta.title, created_at_utc: meta.created_at_utc, edited_at_utc: meta.edited_at_utc, uk_date: meta.uk_date },
    assets, incomplete_assets, liquidity, unknown_items, new_sections: [], hints, parse_warnings,
  };
}
