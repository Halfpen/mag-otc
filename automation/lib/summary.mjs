const NAME = ck => ck.split('|')[1];
const CORE = new Set(['coins|BTC', 'coins|ETH', 'coins|SOL', 'coins|BNB']);

function kdBits(e) {
  const bits = [];
  if (e.jl) bits.push(e.jl);
  else if (e.kd) bits.push('kd-' + e.kd);
  bits.push('場外 ' + e.mag);
  bits.push('爆破 ' + (e.brk > 0 ? '+' : '') + e.brk);
  bits.push('價 ' + (e.price || '—'));
  if (e.ref != null) bits.push('參考 mag ' + e.ref);
  return bits.join('｜');
}

export function renderSummary(st) {
  const L = [];
  if (!st.ok) {
    L.push('# ⚠️ Mag 自動更新：' + (st.date || '') + ' 冇寫入', '');
    L.push('原因（任何一項都會停）：');
    for (const e of st.errors || []) L.push('- ' + e);
    for (const v of (st.validations || []).filter(v => !v.ok && v.level === 'block')) L.push('- 驗證 ' + v.id + '：' + v.detail);
    L.push('', '請入 mag_admin.html 人手處理，或者修正之後重跑。');
    if (st.run_dir) L.push('', '運行資料夾：' + st.run_dir);
    return L.join('\n') + '\n';
  }
  const mode = st.applied ? (st.committed ? '已寫入並 push' : '已寫入本地 repo（未 commit）') : 'DRY-RUN（冇寫入）';
  const blanks = st.blank_assets || [];
  const kdEvents = st.kd_events || [];
  const switches = st.period_switch || [];
  const switchCks = new Set(switches.map(e => e.ck));
  const kdByCk = new Map(kdEvents.map(e => [e.ck, e]));
  const kdInSwitch = kdEvents.filter(e => switchCks.has(e.ck)).length;
  const kdOther = kdEvents.filter(e => !switchCks.has(e.ck));

  L.push('# Mag ' + st.date + ' 更新摘要（' + mode + '）', '');
  if (blanks.length) {
    L.push('## ⚠️ 留空資產（' + blanks.length + '）');
    L.push('以下資產今日喺 data.json 同 index.html **留空**，其他資產已照常更新。之後可以用 mag_admin.html 補返，或者等魔方改原文之後重跑。');
    for (const b of blanks) {
      const core = b.core || CORE.has(b.ck) ? '　**⚠️ 四大幣：每日操作分析可能出唔到或者用上一欄**' : '';
      L.push('- **' + NAME(b.ck) + '**（' + b.ck + '）：' + b.reason + core);
      if (b.source_text) L.push('  - 原文：' + String(b.source_text).replace(/\n/g, ' / '));
    }
    L.push('');
  }
  L.push('- 魔方發文：' + st.uk_created_time + '（英國時間）｜抓價 K 線：' + st.candle_uk + '–' + st.candle_close_uk + '（英國時間，5 分鐘收市價）');
  const kdLabel = kdInSwitch ? ('KD 事件：' + kdEvents.length + '（含 ' + kdInSwitch + ' 個轉期 D1）') : ('KD 事件：' + kdEvents.length);
  L.push('- 資產：' + st.asset_count + (blanks.length ? '｜留空：' + blanks.map(b => NAME(b.ck)).join('、') : '') + '｜' + kdLabel + '｜逼近：' + (st.zj || []).length);

  if (switches.length) {
    L.push('', '## 轉期（D1）');
    for (const e of switches) {
      const k = kdByCk.get(e.ck);
      L.push('- ' + NAME(e.ck) + '：' + e.from + ' → ' + e.period + (k ? '｜' + kdBits(k) : ''));
    }
  }

  L.push('', '## KD 事件');
  if (!kdOther.length) L.push(kdEvents.length ? '- 無（KD 事件全部係轉期 D1，見上面）' : '- 今日冇 KD 事件');
  for (const e of kdOther) L.push('- **' + NAME(e.ck) + '**：kd-' + e.kd + (e.jl ? '　' + e.jl : '') + '｜' + e.period + '｜場外 ' + e.mag + '｜爆破 ' + (e.brk > 0 ? '+' : '') + e.brk + '｜價 ' + (e.price || '—') + (e.ref != null ? '｜參考 mag ' + e.ref : ''));

  if ((st.zj || []).length) { L.push('', '## 逼近'); L.push('- ' + st.zj.map(NAME).join('、')); }
  if (st.liq) L.push('', '## 流動性', '- ' + Object.entries(st.liq.coins || {}).map(([k, v]) => k + ' ' + (v > 0 ? '+' : '') + v + '億').join('，') + '｜淨資金 ' + st.liq.net + '億｜場內' + st.liq.inner + '・場外' + st.liq.outer + '・方向' + st.liq.dir);
  const warns = (st.validations || []).filter(v => !v.ok);
  if (warns.length || (st.ignored_unknown || []).length) {
    L.push('', '## 提示');
    for (const v of warns) L.push('- ' + v.id + '：' + v.detail);
    for (const u of st.ignored_unknown || []) L.push('- 已略過：' + u.name + '（' + u.reason + '）');
  }
  L.push('', '> 提醒：訊號已經出咗，跟返你自己嘅規則落單；價位一時逆轉唔等於要即刻走。');
  return L.join('\n') + '\n';
}
