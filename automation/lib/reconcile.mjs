import { IGNORED_UNKNOWN, THRESHOLDS } from '../config.mjs';

const norm = s => String(s || '').replace(/\s+/g, '');
const tokens = s => (String(s || '').match(/-?\d+(?:\.\d+)?/g) || []);
export const isIgnored = u => IGNORED_UNKNOWN.find(r => r.pattern.test(u.name || '') || r.pattern.test(u.source_text || ''));

const isInt = v => Number.isInteger(v);
const isPeriod = v => v === '進場期' || v === '退場期';
// 完整 = mag／brk／day 都係整數，而且 period_type 係進場期／退場期
export const isComplete = a => !!a && isInt(a.mag) && isInt(a.brk) && isInt(a.day) && isPeriod(a.period_type);
function missingOf(a) {
  if (!a) return ['absent'];
  const m = [];
  if (!isInt(a.mag)) m.push('mag');
  if (!isInt(a.brk)) m.push('brk');
  if (!isPeriod(a.period_type)) m.push('period_type');
  if (!isInt(a.day)) m.push('day');
  return m;
}
const FIELD_ZH = { mag: '場外指數', brk: '爆破指數', period_type: '進／退場期', day: '日數', absent: '原文冇呢個標的' };

export function validateSchema(j, who) {
  const e = [];
  if (!j || typeof j !== 'object') return [who + ': 唔係 JSON object'];
  if (j.schema_version !== 1) e.push(who + ': schema_version 要係 1');
  for (const k of ['assets', 'unknown_items', 'new_sections', 'hints']) if (!Array.isArray(j[k])) e.push(who + ': 缺 ' + k + '[]');
  if (j.incomplete_assets != null && !Array.isArray(j.incomplete_assets)) e.push(who + ': incomplete_assets 要係 array');
  for (const a of j.assets || []) {
    for (const k of ['ck', 'source_text']) if (typeof a[k] !== 'string') e.push(who + ': ' + (a.ck || '?') + ' 缺 ' + k);
    // 唔齊嘅項目（incomplete: true，或者 mag／brk／day 係 null）容許缺欄；之後由兩邊對賬決定係咪留空
    const partial = a.incomplete === true || !isComplete(a);
    if (partial) {
      if (a.period_type != null && typeof a.period_type !== 'string') e.push(who + ': ' + a.ck + ' period_type 唔啱');
      for (const k of ['mag', 'brk', 'day']) if (a[k] != null && !isInt(a[k])) e.push(who + ': ' + a.ck + ' ' + k + ' 唔係整數');
      continue;
    }
    if (typeof a.period_type !== 'string') e.push(who + ': ' + (a.ck || '?') + ' 缺 period_type');
    for (const k of ['mag', 'brk', 'day']) if (!isInt(a[k])) e.push(who + ': ' + a.ck + ' ' + k + ' 唔係整數');
    if (typeof a.zj !== 'boolean') e.push(who + ': ' + a.ck + ' zj 唔係 boolean');
    if (!isPeriod(a.period_type)) e.push(who + ': ' + a.ck + ' period_type 唔啱');
  }
  for (const a of j.incomplete_assets || []) {
    if (!a || typeof a.ck !== 'string') e.push(who + ': incomplete_assets 缺 ck');
  }
  return e;
}

// 反幻覺：數字要喺 source_text 以獨立數字出現，而 source_text 要喺 Notion 原文出現
function grounding(a, rawNorm, who) {
  const e = [], t = tokens(a.source_text);
  if (!rawNorm.includes(norm(a.source_text))) e.push(`${who}: ${a.ck} source_text 唔喺原文`);
  if (!t.includes(String(a.mag))) e.push(`${who}: ${a.ck} mag=${a.mag} 唔喺 source_text`);
  if (!t.includes(String(a.brk))) e.push(`${who}: ${a.ck} brk=${a.brk} 唔喺 source_text`);
  if (!t.includes(String(a.day))) e.push(`${who}: ${a.ck} day=${a.day} 唔喺 source_text`);
  return e;
}

function indexSide(j, who, known, errors) {
  const complete = new Map(), partial = new Map();
  const put = (a, bucket) => {
    if (!a || typeof a.ck !== 'string') return;
    if (!known.has(a.ck)) { errors.push(who + ': 未知 ck ' + a.ck); return; }
    if (complete.has(a.ck) || partial.has(a.ck)) { errors.push(who + ': ck 重複 ' + a.ck); return; }
    bucket.set(a.ck, a);
  };
  for (const a of j.assets || []) put(a, isComplete(a) && a.incomplete !== true ? complete : partial);
  for (const a of j.incomplete_assets || []) {
    if (complete.has(a.ck)) { errors.push(who + ': ' + a.ck + ' 同時出現喺完整同唔齊清單'); continue; }
    put(a, partial);
  }
  return { complete, partial };
}

// 原文入面，呢個標的自己嗰段係咪其實有齊 mag、brk、日數。
// 如果有，就唔係「魔方漏寫」，而係解析漏咗 → 唔可以留空，要擋。
function sourceLooksComplete(ck, partials, rawText, reg) {
  const texts = partials.map(a => a && a.source_text).filter(Boolean);
  if (!texts.length) {
    // 兩邊都冇列出：用名稱別名喺原文搵可能嘅段落
    const aliases = Object.entries(reg.nameToCk || {}).filter(([, v]) => v === ck).map(([n]) => n);
    const lines = String(rawText || '').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const up = lines[i].toUpperCase();
      if (aliases.some(n => n && up.includes(String(n).toUpperCase()))) texts.push(lines.slice(i, i + 4).join('\n'));
    }
  }
  for (const text of texts) {
    const mag = /[场場]外指[数數]?\s*\d+/.test(text);
    const brk = /爆破指[数數]?\s*[:：]?\s*-?\d+/.test(text);
    const day = /[进進退].{0,8}[场場][期]?\s*第?\s*\d+/.test(text) || /[進退]場[期]?D\d+/.test(text);
    if (mag && brk && day) return true;
  }
  return false;
}

export function blankLimit(n) {
  const byCount = THRESHOLDS.maxBlankAssets ?? 5;
  const byRatio = Math.floor(n * (THRESHOLDS.maxBlankRatio ?? 0.10));
  return Math.min(byCount, byRatio);
}

export function reconcile(regex, ai, rawText, reg, meta) {
  const errors = [], warnings = [];
  errors.push(...validateSchema(ai, 'ai'), ...validateSchema(regex, 'regex'));
  if (errors.length) return { ok: false, errors, warnings, blank_assets: [] };
  const rawNorm = norm(rawText), known = new Set(reg.assets.map(a => a.ck));
  if (ai.post && ai.post.uk_date && ai.post.uk_date !== meta.uk_date) errors.push('ai.post.uk_date 同 Notion 建立日期唔一致');

  const R = indexSide(regex, 'regex', known, errors);
  const I = indexSide(ai, 'ai', known, errors);

  const blanks = [];
  for (const asset of reg.assets) {
    const ck = asset.ck;
    const rc = R.complete.get(ck), ic = I.complete.get(ck);
    const rp = R.partial.get(ck), ip = I.partial.get(ck);
    if (rc && ic) {
      for (const k of ['mag', 'brk', 'period_type', 'day', 'zj']) if (rc[k] !== ic[k]) errors.push(`${ck} ${k} 唔一致：regex=${rc[k]} ai=${ic[k]}`);
      if ((rc.period_unit || '天') !== (ic.period_unit || '天')) warnings.push(`${ck} period_unit 唔一致`);
      errors.push(...grounding(rc, rawNorm, 'regex'), ...grounding(ic, rawNorm, 'ai'));
      continue;
    }
    if (rc || ic) {
      // 一邊抽到完整數據，另一邊冇或者唔齊 → 可能係單邊解析出錯，唔可以靜靜雞留空
      const who = rc ? 'regex' : 'ai';
      const other = rc ? 'ai' : 'regex';
      errors.push(`${ck} 只有 ${who} 抽到完整數據（${other} ${(rc ? ip : rp) ? '數據唔齊' : '冇呢項'}）：唔可以留空，要人手核對`);
      continue;
    }
    // 兩邊都冇完整數據
    if (sourceLooksComplete(ck, [rp, ip], rawText, reg)) {
      errors.push(`${ck} 兩邊都冇完整數據，但原文段落似乎有齊場外／爆破／日數：可能係解析漏咗，唔留空`);
      continue;
    }
    const src = (ip && ip.source_text) || (rp && rp.source_text) || '';
    const hasMagLine = /[场場]外指[数數]?\s*\d+/.test(src);
    const miss = [...new Set([...missingOf(rp), ...missingOf(ip)])];
    let reason;
    if ((!rp && !ip) || !hasMagLine) reason = '原文冇呢個標的嘅數據（兩邊都冇抽到完整項目）';
    else {
      const fields = miss.filter(x => x !== 'absent').map(x => FIELD_ZH[x] || x);
      reason = fields.length ? '原文數據唔齊：缺 ' + fields.join('、') : '原文數據唔齊';
    }
    blanks.push({ ck, reason, missing: miss, source_text: hasMagLine ? src : '', core: ['coins|BTC', 'coins|ETH', 'coins|SOL', 'coins|BNB'].includes(ck) });
  }

  const limit = blankLimit(reg.assets.length);
  if (blanks.length > limit) errors.push(`留空資產太多：${blanks.length} 項（上限 ${limit}，即最多 5 項而且唔超過名單 10%）。可能係 Notion 抓取失敗或者格式大改，成日擋低。留空候選：${blanks.map(b => b.ck).join(', ')}`);
  else for (const b of blanks) warnings.push(`留空 ${b.ck}：${b.reason}${b.core ? '（四大幣，每日操作分析可能受影響）' : ''}`);

  // 流動性
  const L = x => x ? JSON.stringify({ coins: Object.fromEntries(Object.entries(x.coins || {}).sort()), net: x.net, inner: x.inner || '', outer: x.outer || '', dir: x.dir || '' }) : 'null';
  if (L(regex.liquidity) !== L(ai.liquidity)) errors.push('流動性唔一致：regex=' + L(regex.liquidity) + ' ai=' + L(ai.liquidity));
  // 未識別：兩邊 (mag,brk) 要一樣；未列入略過名單 → 擋
  const U = arr => arr.map(u => `${u.mag}/${u.brk}`).sort().join(',');
  if (U(regex.unknown_items) !== U(ai.unknown_items)) errors.push('unknown_items 唔一致：regex=[' + U(regex.unknown_items) + '] ai=[' + U(ai.unknown_items) + ']');
  for (const u of ai.unknown_items) if (!isIgnored(u)) errors.push('未識別標的：' + (u.name || '?') + '｜' + String(u.source_text).slice(0, 60));
  for (const s of ai.new_sections) errors.push('AI 報新分區：' + (s.heading || '') + '｜' + String(s.source_text || '').slice(0, 80));
  for (const w of [...(regex.parse_warnings || []), ...(ai.parse_warnings || [])]) {
    if (w && w.type === 'duplicate') errors.push('同一標的出現兩次：' + w.ck);
    else if (w) warnings.push('parse_warning: ' + JSON.stringify(w).slice(0, 160));
  }
  const ignored = regex.unknown_items.filter(isIgnored).map(u => ({ name: u.name, reason: isIgnored(u).reason }));
  const completeCount = reg.assets.filter(a => R.complete.has(a.ck) && I.complete.has(a.ck)).length;
  return { ok: errors.length === 0, errors, warnings, ignored_unknown: ignored, asset_count: completeCount, blank_assets: errors.length ? [] : blanks, blank_candidates: blanks };
}
