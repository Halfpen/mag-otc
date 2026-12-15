// buildNewHtml / makeCell / putLiqData / ensureAssetRow / patchDataJson 移植
// 分別：①價格直接寫入新格（admin 係兩次 commit：先空格、後注入）②重跑同一日 data.json 係「覆蓋」唔係合併（admin 合併會留低舊欄位，例如 12/15 MU 嘅 zj）

export function makeCell(row, date, priceDisplay) {
  const { ck, mag, brk, period, kd, jl, zj } = row;
  const isJin = period.startsWith('進場期');
  const base = isJin ? (brk > 200 ? 'jin-hot' : 'jin') : (brk >= 0 ? 'tui-pos' : 'tui-neg');
  const zjp = zj ? (isJin ? 'zj-jin ' : 'zj-tui ') : '';
  const kds = kd ? ` kd-${kd}` : '';
  const cbCls = brk > 200 ? 'hot' : (brk >= 0 ? 'pos' : 'neg');
  const brkD = brk > 0 ? `+${brk}` : String(brk);
  const pm = period.match(/^([進退])場期(D\d+)$/);
  const cp = pm ? pm[1] + pm[2] : period;
  const te = kd === 'jin-tp' ? '【做多止盈】' : (kd === 'tui-tp' ? '【做空止盈】' : '');
  const key = ck.split('|')[1];
  const title = `${date} ${key}: mag=${mag}, brk=${brk}, ${period}${te}`;
  const lieJl = new Set(['劣進', '劣退', '止盈多', '止盈空']);
  const jlDiv = jl ? `\n          <div class="jl ${lieJl.has(jl) ? 'lie' : 'yu'}">${jl}</div>` : '';
  return `        <td class="today-col ${zjp}${base}${kds}" data-ck="${ck}" title="${title}">\n` +
    `          <div class="cp">${cp}</div>\n` + `          <div class="cv">${mag}</div>\n` +
    `          <div class="cb ${cbCls}">${brkD}</div>\n` + `          <div class="pr">${priceDisplay || ''}</div>${jlDiv}\n` + `        </td>`;
}

export function putLiqData(h, dt, liq) {
  const open = '<script id="liq-data" type="application/json">';
  const a = h.indexOf(open); if (a === -1) return h;
  const b = h.indexOf('</' + 'script>', a); if (b === -1) return h;
  const obj = JSON.parse(h.slice(a + open.length, b));
  if (liq) obj[dt] = { coins: liq.coins, net: liq.net, inner: liq.inner, outer: liq.outer, dir: liq.dir };
  else delete obj[dt];
  const sorted = {}; Object.keys(obj).sort().forEach(k => sorted[k] = obj[k]);
  return h.slice(0, a + open.length) + JSON.stringify(sorted).replace(/</g, '\\u003c') + h.slice(b);
}

const GROUPS = [['主要幣種', 'coins'], ['美股', 'stocks'], ['宏觀', 'macro'], ['A股/ETF', 'macro'], ['大宗商品', 'commodities']];
export function ensureAssetRow(h, a) {
  const rid = 'row_' + a.ck.replace('|', '_');
  if (h.includes(`<tr id="${rid}"`)) return h;
  const thead = h.slice(h.indexOf('<thead'), h.indexOf('</thead>'));
  const ncol = (thead.match(/<th[ >]/g) || []).length - 1;
  if (ncol < 1) throw new Error('thead 結構異常');
  const dts = thead.match(/title="\d{4}-\d{2}-\d{2}"/g) || [];
  const lastD = dts.length ? dts[dts.length - 1].slice(7, 17) : '';
  const cells = '<td class="mt"></td>'.repeat(ncol - 1) + (lastD ? `<td class="mt" data-d="${lastD}"></td>` : '<td class="mt"></td>');
  const g = a.group || (GROUPS.find(x => x[1] === a.ck.split('|')[0]) || GROUPS[0])[0];
  const re = new RegExp('<tr id="(row_[^"]+)" data-g="' + g.replace(/[.*+?^$\{\}()|[\]\\\/]/g, '\\$&') + '"', 'g');
  let m, last = null;
  while ((m = re.exec(h)) !== null) last = m;
  if (!last) throw new Error('index.html 找不到分組：' + g);
  const nextTr = h.indexOf('<tr', last.index + 5);
  const pos = nextTr !== -1 ? nextTr : h.indexOf('</tbody>', last.index);
  h = h.slice(0, pos) + `<tr id="${rid}" data-g="${g}"><td class="nm">${a.display}</td>${cells}\n</tr>` + h.slice(pos);
  return h;   // 註：admin 仲會加資產勾選框；新資產應該由人手經 admin 加，自動化遇到會 alert
}

export function buildNewHtml(html, date, rows, liq, priceOf) {
  let h = html.replace(/\btoday-col /g, '');
  const [mo, dy] = date.slice(5).split('-').map(Number);
  const label = `${mo}/${dy}`;
  for (const row of rows) {                                    // 清除同日舊格（重跑）
    const marker = `data-ck="${row.ck}" title="${date} `;
    let safety = 0;
    while (h.includes(marker) && safety++ < 30) {
      const mIdx = h.indexOf(marker), tdStart = h.lastIndexOf('<td', mIdx), tdEnd = h.indexOf('</td>', mIdx) + 5;
      // 連同前面嘅縮排同換行一齊刪（admin 只刪 '\n'，重跑會留低空白行；12/15 repo 因此多咗 49 行空白）
      const nl = h.lastIndexOf('\n', tdStart);
      const start = (nl !== -1 && /^[ \t]*$/.test(h.slice(nl + 1, tdStart))) ? nl : tdStart;
      h = h.slice(0, start) + h.slice(tdEnd);
    }
  }
  { const ph = `<td class="mt" data-d="${date}"></td>`;
    while (h.includes('\n        ' + ph)) h = h.replace('\n        ' + ph, '');
    while (h.includes(ph)) h = h.replace(ph, ''); }
  const thPlain = `<th title="${date}">${label}</th>`, thToday = `<th class="today" title="${date}">${label}</th>`;
  for (const th of [thPlain, thToday]) {
    while (h.includes('\n        ' + th)) h = h.replace('\n        ' + th, '');
    while (h.includes(th)) h = h.replace(th, '');
  }
  // 降級所有舊嘅 th.today（只有最新一欄保留 today）。
  // admin 舊版用 "08/24" 去搵 "8/24"，由 2026-08-24 起一直降級失敗（repo 曾累積 92 個 th.today）；
  // 呢度唔靠 label，直接按 class 降級，保留原本 label 文字。
  h = h.replace(/<th class="today" title="(\d{4}-\d{2}-\d{2})">/g, '<th title="$1">');
  for (const row of rows) {
    const rowId = `id="row_${row.ck.replace('|', '_')}"`;
    const rowIdx = h.indexOf(rowId);
    if (rowIdx === -1) { if (row.mag === '') continue; throw new Error('找不到 row: ' + row.ck); }
    const nextTr = h.indexOf('<tr', rowIdx);
    const rowEnd = nextTr !== -1 ? nextTr : h.indexOf('</tbody>', rowIdx);
    const lastTd = h.lastIndexOf('</td>', rowEnd);
    if (lastTd < rowIdx) throw new Error('row 結構異常: ' + row.ck);
    const pos = lastTd + 5;
    const cell = row.mag === '' ? `        <td class="mt" data-d="${date}"></td>` : makeCell(row, date, priceOf(row.ck));
    h = h.slice(0, pos) + '\n' + cell + h.slice(pos);
  }
  const tEnd = h.indexOf('</thead>'), trEnd = h.lastIndexOf('</tr>', tEnd);
  if (trEnd === -1) throw new Error('thead 結構異常');
  h = h.slice(0, trEnd) + `\n        <th class="today" title="${date}">${label}</th>` + h.slice(trEnd);
  return putLiqData(h, date, liq);
}

export function patchDataJson(data, date, rows, liq, priceValueOf) {
  const d = structuredClone(data);
  for (const row of rows) {
    if (!d.rows[row.ck]) d.rows[row.ck] = {};
    if (row.mag === '') { delete d.rows[row.ck][date]; continue; }
    const rec = { mag: row.mag, brk: row.brk, period: row.period };
    if (row.kd) rec.kd = row.kd;
    if (row.jl) rec.jl = row.jl;
    if (row.zj) rec.zj = true;
    const pv = priceValueOf(row.ck); if (pv != null) rec.price = pv;
    d.rows[row.ck][date] = rec;                                  // 覆蓋，唔合併
  }
  if (!d.cols.includes(date)) { d.cols.push(date); d.cols.sort(); }
  if (!d.liq) d.liq = {};
  if (liq) d.liq[date] = liq; else delete d.liq[date];
  return d;
}
