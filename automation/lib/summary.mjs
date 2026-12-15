const NAME = ck => ck.split('|')[1];
export function renderSummary(st) {
  const L = [];
  if (!st.ok) {
    L.push(`# ⚠️ Mag 自動更新：${st.date || ''} 冇寫入`, '');
    L.push('原因（任何一項都會停）：');
    for (const e of st.errors || []) L.push('- ' + e);
    for (const v of (st.validations || []).filter(v => !v.ok && v.level === 'block')) L.push(`- 驗證 \`${v.id}\`：${v.detail}`);
    L.push('', '請入 mag_admin.html 人手處理，或者修正之後重跑。');
    if (st.run_dir) L.push('', '運行資料夾：' + st.run_dir);
    return L.join('\n') + '\n';
  }
  const mode = st.applied ? (st.committed ? '已寫入並 push' : '已寫入本地 repo（未 commit）') : 'DRY-RUN（冇寫入）';
  L.push(`# Mag ${st.date} 更新摘要（${mode}）`, '');
  L.push(`- 魔方發文：${st.uk_created_time}（英國時間）｜抓價 K 線：${st.candle_uk}–${st.candle_close_uk}（英國時間，5 分鐘收市價）`);
  L.push(`- 資產：${st.asset_count}｜KD 事件：${st.kd_events.length}｜逼近：${st.zj.length}`);
  L.push('', '## KD 事件');
  if (!st.kd_events.length) L.push('- 今日冇 KD 事件');
  for (const e of st.kd_events) L.push(`- **${NAME(e.ck)}**：kd-${e.kd}${e.jl ? '　' + e.jl : ''}｜${e.period}｜場外 ${e.mag}｜爆破 ${e.brk > 0 ? '+' : ''}${e.brk}｜價 ${e.price || '—'}${e.ref != null ? '｜參考 mag ' + e.ref : ''}`);
  if (st.period_switch.length) { L.push('', '## 轉期（D1）'); for (const e of st.period_switch) L.push(`- ${NAME(e.ck)}：${e.from} → ${e.period}`); }
  if (st.zj.length) { L.push('', '## 逼近'); L.push('- ' + st.zj.map(NAME).join('、')); }
  if (st.liq) L.push('', '## 流動性', `- ${Object.entries(st.liq.coins || {}).map(([k, v]) => k + ' ' + (v > 0 ? '+' : '') + v + '億').join('，')}｜淨資金 ${st.liq.net}億｜場內${st.liq.inner}・場外${st.liq.outer}・方向${st.liq.dir}`);
  const warns = (st.validations || []).filter(v => !v.ok);
  if (warns.length || (st.ignored_unknown || []).length) {
    L.push('', '## 提示');
    for (const v of warns) L.push(`- \`${v.id}\`：${v.detail}`);
    for (const u of st.ignored_unknown || []) L.push(`- 已略過：${u.name}（${u.reason}）`);
  }
  L.push('', '> 提醒：訊號已經出咗，跟返你自己嘅規則落單；價位一時逆轉唔等於要即刻走。');
  return L.join('\n') + '\n';
}
