// computeKdJl 移植自 mag_admin.html（歷史由 index.html 嘅 title 屬性掃出，同 admin 一樣）
const getDN = p => { const m = p && p.match(/D(\d+)/); return m ? +m[1] : 0; };

export function htmlHistory(html) {
  const cache = new Map();
  return (ck, date) => {
    let all = cache.get(ck);
    if (!all) {
      const ticker = ck.split('|')[1].replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
      const re = new RegExp('title="(\\d{4}-\\d{2}-\\d{2}) ' + ticker + ': mag=(-?[\\d.]+), brk=([+\\-]?[\\d.]+), ([^"【]+)(?:【[^"]*】)?"', 'g');
      all = []; let m;
      while ((m = re.exec(html)) !== null) all.push({ date: m[1], mag: +m[2], brk: +m[3], period: m[4].trim() });
      cache.set(ck, all);
    }
    const out = [];
    for (const c of all) { if (c.date >= date) break; out.push(c); }
    return out;
  };
}

function getD1RefMag(cells, isJin) {
  let lastJinKd = null, lastTuiKd = null, lastTuiDrop200 = null, lastJinNegPos = null, prevB = null, pJ = null;
  for (const c of cells) {
    const cJin = c.period.startsWith('進場期'), day = getDN(c.period);
    const subD1 = day !== 1 && pJ !== null && pJ !== cJin && !((cJin && prevB > 200 && c.brk <= 200) || (!cJin && prevB < 0 && c.brk >= 0));
    pJ = cJin;
    if (day === 1 || subD1) { if (cJin) lastJinKd = { date: c.date, mag: c.mag }; else lastTuiKd = { date: c.date, mag: c.mag }; }
    else if (prevB !== null) {
      if (cJin && prevB > 200 && c.brk <= 200) lastJinKd = { date: c.date, mag: c.mag };
      else if (!cJin && prevB < 0 && c.brk >= 0) lastTuiKd = { date: c.date, mag: c.mag };
      else if (!cJin && prevB > 200 && c.brk <= 200) lastTuiDrop200 = { date: c.date, mag: c.mag };
      else if (cJin && prevB < 0 && c.brk >= 0) lastJinNegPos = { date: c.date, mag: c.mag };
    }
    prevB = c.brk;
  }
  const pick = (a, b) => { if (!a && !b) return null; if (!a) return b.mag; if (!b) return a.mag; return a.date > b.date ? a.mag : b.mag; };
  return isJin ? pick(lastJinKd, lastTuiDrop200) : pick(lastTuiKd, lastJinNegPos);
}

function getLastKdInCurrentPeriod(cells, isJin) {
  let lastMag = null, prevB = null, curJin = null;
  for (const c of cells) {
    const cJin = c.period.startsWith('進場期'), day = getDN(c.period);
    const sw = curJin !== null && curJin !== cJin;
    const subD1 = day !== 1 && sw && !((cJin && prevB > 200 && c.brk <= 200) || (!cJin && prevB < 0 && c.brk >= 0));
    if (curJin !== cJin) { curJin = cJin; if (cJin !== isJin) lastMag = null; }
    if (cJin === isJin) {
      if (day === 1 || subD1) lastMag = c.mag;
      else if (prevB !== null) {
        if (isJin && prevB > 200 && c.brk <= 200) lastMag = c.mag;
        else if (!isJin && prevB < 0 && c.brk >= 0) lastMag = c.mag;
      }
    }
    prevB = c.brk;
  }
  return lastMag;
}

export function computeKdJl(cells, mag, brk, period) {
  if (!period || mag === '' || brk === '' || mag == null || brk == null) return { kd: '', jl: '', ref: null };
  const isJin = period.startsWith('進場期'), day = getDN(period);
  const prevB = cells.length ? cells[cells.length - 1].brk : null;
  let kd = '', jl = '', ref = null;
  const isDnKd = day > 1 && prevB !== null && ((isJin && prevB > 200 && brk <= 200) || (!isJin && prevB < 0 && brk >= 0));
  const d1Exists = cells.length ? cells[cells.length - 1].period.startsWith('進場期') === isJin : false;
  const isD1 = day === 1 || (!isDnKd && !d1Exists);
  if (isD1) {
    kd = isJin ? 'jin' : 'tui';
    ref = getD1RefMag(cells, isJin);
    if (isJin) jl = brk >= 200 ? '劣進' : (!ref || mag > ref) ? '優進' : '劣進';
    else jl = brk <= 0 ? '劣退' : (!ref || mag < ref) ? '優退' : '劣退';
  } else if (isDnKd) {
    const pkm = getLastKdInCurrentPeriod(cells, isJin); ref = pkm;
    if (isJin) { kd = (pkm !== null && mag < pkm) ? 'jin-tp' : 'jin'; if (pkm !== null) jl = mag > pkm ? '續抱多' : mag < pkm ? '止盈多' : ''; }
    else { kd = (pkm !== null && mag > pkm) ? 'tui-tp' : 'tui'; if (pkm !== null) jl = mag < pkm ? '續抱空' : mag > pkm ? '止盈空' : ''; }
  }
  return { kd, jl, ref };
}

// 用 index.html 已存嘅 kd-xxx class 同 jl div 驗證移植版能否重現歷史
export function verifyKdHistory(html, since, until = '9999-12-31') {
  const hist = htmlHistory(html);
  const re = /<td class="([^"]*)" data-ck="([^"]+)" title="(\d{4}-\d{2}-\d{2}) [^:]+: mag=(-?[\d.]+), brk=([+\-]?[\d.]+), ([^"【]+)(?:【[^"]*】)?">([\s\S]*?)<\/td>/g;
  let m, n = 0, ok = 0; const diffs = [];
  while ((m = re.exec(html)) !== null) {
    const [, cls, ck, date, mag, brk, period, inner] = m;
    if (date < since || date >= until) continue;
    const kdM = cls.match(/\bkd-(jin-tp|tui-tp|jin|tui)\b/); const jlM = inner.match(/<div class="jl [a-z]+">([^<]*)<\/div>/);
    const stored = { kd: kdM ? kdM[1] : '', jl: jlM ? jlM[1] : '' };
    const r = computeKdJl(hist(ck, date), +mag, +brk, period.trim());
    n++;
    if (r.kd === stored.kd && r.jl === stored.jl) ok++; else diffs.push({ ck, date, stored, computed: { kd: r.kd, jl: r.jl } });
  }
  return { checked: n, ok, diffs };
}
