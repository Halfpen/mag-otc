import { blankLimit } from './reconcile.mjs';
import { THRESHOLDS } from '../config.mjs';
import { daysBetween } from './util.mjs';

const chk = (id, level, ok, detail) => ({ id, level, ok, detail });
const esc = s => s.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');

export function stripDayHtml(h, date) {
  h = h.replace(/\btoday-col /g, '').replace(/<th class="today" title=/g, '<th title=');
  h = h.replace(new RegExp('\\n\\s*<td class="[^"]*" data-ck="[^"]+" title="' + date + ' [\\s\\S]*?</td>', 'g'), '');
  h = h.replace(new RegExp('\\n\\s*<td class="mt" data-d="' + date + '"></td>', 'g'), '');
  h = h.replace(new RegExp('\\n\\s*<th title="' + date + '">[^<]*</th>', 'g'), '');
  return h.replace(/(<script id="liq-data" type="application\/json">)[\s\S]*?(<\/script>)/, '$1$2');
}
function liqObj(h) {
  const m = h.match(/<script id="liq-data" type="application\/json">([\s\S]*?)<\/script>/);
  return m ? JSON.parse(m[1]) : null;
}
function stripDayData(d, date) {
  const c = structuredClone(d);
  for (const ck of Object.keys(c.rows)) { delete c.rows[ck][date]; if (!Object.keys(c.rows[ck]).length) delete c.rows[ck]; }
  c.cols = c.cols.filter(x => x !== date);
  if (c.liq) delete c.liq[date];
  return JSON.stringify(c);
}
export function cellsForDate(h, date) {
  const re = new RegExp('<td class="([^"]*)" data-ck="([^"]+)" title="' + date + ' [^:]+: mag=(-?[\\d.]+), brk=([+\\-]?[\\d.]+), ([^"【]+)(?:【[^"]*】)?">([\\s\\S]*?)</td>', 'g');
  const out = {}; let m;
  while ((m = re.exec(h)) !== null) {
    const kd = (m[1].match(/\bkd-(jin-tp|tui-tp|jin|tui)\b/) || [])[1] || '';
    const jl = (m[6].match(/<div class="jl [a-z]+">([^<]*)<\/div>/) || [])[1] || '';
    const pr = (m[6].match(/<div class="pr">([^<]*)<\/div>/) || [])[1] || '';
    (out[m[2]] = out[m[2]] || []).push({ mag: +m[3], brk: +m[4], period: m[5].trim(), kd, jl, pr, zj: /\bzj-(jin|tui)\b/.test(m[1]) });
  }
  return out;
}

export function runValidations(ctx) {
  const { date, reg, rows, data, newData, html, newHtml, prices, kdVerify, rerun, dataRaw, hints, hist } = ctx;
  const res = [];
  // 1 日期
  const lastCol = data.cols[data.cols.length - 1];
  if (date > lastCol) res.push(chk('date_new', 'block', true, `新日期 ${date}（上一日 ${lastCol}）`));
  else if (date === lastCol) res.push(chk('date_new', rerun ? 'warn' : 'block', !!rerun, rerun ? `重跑 ${date}：覆蓋同日數據` : `${date} 已存在（要重跑請加 --rerun）`));
  else res.push(chk('date_new', 'block', false, `${date} 早過 repo 最新日期 ${lastCol}`));
  // 2 資產數
  const missing = rows.filter(r => r.mag === '').map(r => r.ck);
  const limit = blankLimit(rows.length);
  const within = missing.length > 0 && missing.length <= limit;
  res.push(chk('asset_count', within ? 'warn' : 'block', missing.length === 0,
    `${rows.length - missing.length}/${rows.length}（內建 + assets_extra.json）` + (missing.length ? '；留空：' + missing.join(', ') + (within ? '（' + missing.length + ' ≤ 上限 ' + limit + '，其他資產照更新）' : '（超過上限 ' + limit + '，擋）') : '')));
  // 3 新資產要先有 row
  const noRow = reg.assets.filter(a => !html.includes(`<tr id="row_${a.ck.replace('|', '_')}"`)).map(a => a.ck);
  res.push(chk('asset_rows_exist', 'block', noRow.length === 0, noRow.length ? 'index.html 未有呢啲行：' + noRow.join(', ') : '全部資產行存在'));
  // 4 D 數連續性 + 5 跳動
  const dBad = [], jBad = [], first = [];
  for (const r of rows) {
    if (r.mag === '') continue;
    const p = r.prev;
    if (!p) { first.push(r.ck); continue; }
    const gap = daysBetween(p.date, date);
    const pm = p.period.match(/^(進場期|退場期)D(\d+)$/), sameType = pm && pm[1] === r.period_type;
    if (!pm) dBad.push(`${r.ck} 上一格 period 唔識讀（${p.period}）`);
    else if (sameType) { const delta = r.day - +pm[2]; if (delta < 1 || delta > gap + 1) dBad.push(`${r.ck} ${p.period}(${p.date}) → ${r.period}（相隔 ${gap} 日）`); }
    else if (r.day > gap + 1) dBad.push(`${r.ck} 轉期但 D${r.day} > 相隔日數+1（${p.period}@ ${p.date}）`);
    const dm = Math.abs(r.mag - p.mag), db = Math.abs(r.brk - p.brk);
    if (dm > THRESHOLDS.maxMagJump) jBad.push(`${r.ck} mag ${p.mag}→${r.mag}`);
    if (db > THRESHOLDS.maxBrkJump) jBad.push(`${r.ck} brk ${p.brk}→${r.brk}`);
  }
  res.push(chk('d_continuity', 'block', dBad.length === 0, dBad.length ? dBad.join('；') : 'D 數全部連續'));
  res.push(chk('jump_threshold', 'block', jBad.length === 0, jBad.length ? jBad.join('；') : `冇超過 |Δmag|>${THRESHOLDS.maxMagJump} / |Δbrk|>${THRESHOLDS.maxBrkJump}`));
  if (first.length) res.push(chk('first_cell', 'warn', false, '冇歷史（第一格）：' + first.join(', ')));
  // 6 KD 移植對歷史
  res.push(chk('kd_history_verify', 'warn', kdVerify.diffs.length === 0, `最近 ${THRESHOLDS.kdVerifyDays} 日 ${kdVerify.ok}/${kdVerify.checked} 一致` + (kdVerify.diffs.length ? '；唔一致：' + kdVerify.diffs.map(d => `${d.ck}@ ${d.date} 存=${d.stored.kd}/${d.stored.jl} 算=${d.computed.kd}/${d.computed.jl}`).join('；') : '')));
  // 7 價格
  const pMiss = [], pApprox = [];
  for (const r of rows) {
    if (r.mag === '') continue;
    const p = prices[r.ck]; if (!p || p.mode === 'not_applicable') continue;
    if (!p.display) pMiss.push(`${r.ck}(${p.symbol} ${p.mode}${p.note ? ' ' + p.note : ''})`);
    else if (p.mode !== 'exact') pApprox.push(`${r.ck}(${p.mode}${p.candle_utc ? ' ' + p.candle_utc : ''})`);
  }
  res.push(chk('prices_missing', 'warn', pMiss.length === 0, pMiss.length ? '冇價：' + pMiss.join('，') : '全部有價'));
  if (pApprox.length) res.push(chk('prices_not_exact_candle', 'warn', false, '唔係同一支 5m K 線：' + pApprox.join('，')));
  // 8 index.html vs data.json（新一日）
  const cells = cellsForDate(newHtml, date), cBad = [];
  for (const r of rows) {
    const c = cells[r.ck], d = newData.rows[r.ck] && newData.rows[r.ck][date];
    if (r.mag === '') { if (c || d) cBad.push(r.ck + ' 應該冇數'); continue; }
    if (!c || c.length !== 1) { cBad.push(`${r.ck} index.html 格數=${c ? c.length : 0}`); continue; }
    const x = c[0];
    if (!d || x.mag !== d.mag || x.brk !== d.brk || x.period !== d.period || x.kd !== (d.kd || '') || x.jl !== (d.jl || '') || x.zj !== !!d.zj) cBad.push(r.ck + ' 數值唔一致');
    const pv = d && d.price; if (!!(x.pr && x.pr !== '---') !== (pv != null)) cBad.push(r.ck + ' 價格唔一致');
  }
  res.push(chk('html_data_consistency', 'block', cBad.length === 0, cBad.length ? cBad.join('；') : '新一日 index.html 同 data.json 一致'));
  // 9 改動只限新一日
  const hOk = stripDayHtml(html, date) === stripDayHtml(newHtml, date);
  const lo = liqObj(html) || {}, ln = liqObj(newHtml) || {}; delete lo[date]; delete ln[date];
  const lOk = JSON.stringify(lo) === JSON.stringify(ln);
  const dOk = stripDayData(data, date) === stripDayData(newData, date);
  res.push(chk('diff_only_new_day', 'block', hOk && lOk && dOk, `index.html ${hOk ? 'OK' : '有其他改動'}；liq-data ${lOk ? 'OK' : '有其他改動'}；data.json ${dOk ? 'OK' : '有其他改動'}`));
  // 10 data.json 格式保持（避免 diff 爆）
  const rt = JSON.stringify(data, null, 2);
  res.push(chk('data_json_format', 'warn', rt === dataRaw || rt + '\n' === dataRaw, (rt === dataRaw || rt + '\n' === dataRaw) ? 'JSON.stringify(…,2) 同原檔一致' : '原檔格式唔同，diff 會變大'));
  // 11 魔方「上一個爆破關鍵點」提示對歷史
  for (const h of hints || []) {
    const m = String(h.source_text).match(/[场場]外\s*(\d+)\s*爆破\s*(-?\d+)/);
    if (!m || !h.ck) continue;
    const found = hist(h.ck, date).filter(c => c.mag === +m[1] && c.brk === +m[2]).map(c => c.date);
    res.push(chk('hint_keypoint', 'warn', found.length > 0, `${h.ck} 提示 場外${m[1]} 爆破${m[2]}：` + (found.length ? '歷史有（' + found.join(', ') + '）' : '歷史搵唔到相同格')));
  }
  return res;
}
