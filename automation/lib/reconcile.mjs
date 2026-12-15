import { IGNORED_UNKNOWN } from '../config.mjs';

const norm = s => String(s || '').replace(/\s+/g, '');
const tokens = s => (String(s || '').match(/-?\d+(?:\.\d+)?/g) || []);
export const isIgnored = u => IGNORED_UNKNOWN.find(r => r.pattern.test(u.name || '') || r.pattern.test(u.source_text || ''));

export function validateSchema(j, who) {
  const e = [];
  if (!j || typeof j !== 'object') return [who + ': 唔係 JSON object'];
  if (j.schema_version !== 1) e.push(who + ': schema_version 要係 1');
  for (const k of ['assets', 'unknown_items', 'new_sections', 'hints']) if (!Array.isArray(j[k])) e.push(who + ': 缺 ' + k + '[]');
  for (const a of j.assets || []) {
    for (const k of ['ck', 'source_text', 'period_type']) if (typeof a[k] !== 'string') e.push(who + ': ' + (a.ck || '?') + ' 缺 ' + k);
    for (const k of ['mag', 'brk', 'day']) if (!Number.isInteger(a[k])) e.push(who + ': ' + a.ck + ' ' + k + ' 唔係整數');
    if (typeof a.zj !== 'boolean') e.push(who + ': ' + a.ck + ' zj 唔係 boolean');
    if (!['進場期', '退場期'].includes(a.period_type)) e.push(who + ': ' + a.ck + ' period_type 唔啱');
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

export function reconcile(regex, ai, rawText, reg, meta) {
  const errors = [], warnings = [];
  errors.push(...validateSchema(ai, 'ai'), ...validateSchema(regex, 'regex'));
  if (errors.length) return { ok: false, errors, warnings };
  const rawNorm = norm(rawText), known = new Set(reg.assets.map(a => a.ck));
  if (ai.post && ai.post.uk_date && ai.post.uk_date !== meta.uk_date) errors.push('ai.post.uk_date 同 Notion 建立日期唔一致');
  const R = new Map(regex.assets.map(a => [a.ck, a])), I = new Map();
  for (const a of ai.assets) {
    if (!known.has(a.ck)) errors.push('ai: 未知 ck ' + a.ck);
    if (I.has(a.ck)) errors.push('ai: ck 重複 ' + a.ck);
    I.set(a.ck, a);
  }
  for (const ck of R.keys()) if (!I.has(ck)) errors.push('ai 缺 ' + ck + '（regex 有）');
  for (const ck of I.keys()) if (!R.has(ck)) errors.push('regex 缺 ' + ck + '（ai 有）');
  for (const [ck, r] of R) {
    const a = I.get(ck); if (!a) continue;
    for (const k of ['mag', 'brk', 'period_type', 'day', 'zj']) if (r[k] !== a[k]) errors.push(`${ck} ${k} 唔一致：regex=${r[k]} ai=${a[k]}`);
    if ((r.period_unit || '天') !== (a.period_unit || '天')) warnings.push(`${ck} period_unit 唔一致`);
  }
  for (const a of regex.assets) errors.push(...grounding(a, rawNorm, 'regex'));
  for (const a of ai.assets) errors.push(...grounding(a, rawNorm, 'ai'));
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
  return { ok: errors.length === 0, errors, warnings, ignored_unknown: ignored, asset_count: R.size };
}
