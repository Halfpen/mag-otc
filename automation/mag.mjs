#!/usr/bin/env node
// Mag 每日自動更新 CLI。用法見 automation/README.md
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { THRESHOLDS } from './config.mjs';
import { readJson, writeJson, writeText, exists, ukParts, sleep } from './lib/util.mjs';
import { fetchNotion, pageIdFromUrl } from './lib/notion.mjs';
import { loadRegistry } from './lib/registry.mjs';
import { parseRegex, periodString } from './lib/parse.mjs';
import { reconcile } from './lib/reconcile.mjs';
import { htmlHistory, computeKdJl, verifyKdHistory } from './lib/kd.mjs';
import { fetchPrices, candleFor, waitForCandle } from './lib/prices.mjs';
import { buildNewHtml, patchDataJson } from './lib/patch.mjs';
import { runValidations } from './lib/validate.mjs';
import { renderSummary } from './lib/summary.mjs';
import { commitAndPush } from './lib/commit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO = path.resolve(HERE, '..');
const DEFAULT_RUNS = process.env.MAG_RUNS_DIR || path.resolve(HERE, '..', '..', 'runs');

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); if (v !== undefined) o[k] = v; else if (argv[i + 1] && !argv[i + 1].startsWith('--')) o[k] = argv[++i]; else o[k] = true; }
    else o._.push(a);
  }
  return o;
}
const log = (...x) => console.error('[mag]', ...x);
const P = (dir, f) => path.join(dir, f);
function status(dir, patch) { const p = P(dir, 'status.json'); const s = exists(p) ? readJson(p) : {}; Object.assign(s, patch, { updated_at: new Date().toISOString() }); writeJson(p, s); return s; }

// 1 fetch
async function cmdFetch(o) {
  if (!o.url) throw new Error('要 --url');
  const { meta, lines, blocks } = await fetchNotion(o.url);
  const dir = o['run-dir'] || P(o['runs-root'] || DEFAULT_RUNS, `${meta.uk_date}_${meta.page_id.slice(0, 8)}`);
  fs.mkdirSync(dir, { recursive: true });
  writeText(P(dir, 'raw.txt'), lines.join('\n') + '\n');
  writeJson(P(dir, 'meta.json'), meta);
  writeJson(P(dir, 'blocks.json'), blocks);
  status(dir, { stage: 'fetched', run_dir: dir, date: meta.uk_date });
  log(`fetch OK：${meta.line_count} 行，發文 ${meta.uk_date} ${meta.uk_created_time}（英國時間），最後編輯 ${meta.uk_edited_time}`);
  return dir;
}
// 2 parse-regex
function cmdParse(o) {
  const dir = need(o), repo = o.repo || DEFAULT_REPO;
  const meta = readJson(P(dir, 'meta.json')), raw = fs.readFileSync(P(dir, 'raw.txt'), 'utf8');
  const out = parseRegex(raw, meta, loadRegistry(repo));
  writeJson(P(dir, 'regex.json'), out);
  status(dir, { stage: 'parsed' });
  log(`parse-regex：${out.assets.length} 資產，unknown ${out.unknown_items.length}，hints ${out.hints.length}`);
  return out;
}
// 4 reconcile
function cmdReconcile(o) {
  const dir = need(o), repo = o.repo || DEFAULT_REPO;
  if (!exists(P(dir, 'ai.json'))) throw new Error('未有 ai.json');
  const r = reconcile(readJson(P(dir, 'regex.json')), readJson(P(dir, 'ai.json')), fs.readFileSync(P(dir, 'raw.txt'), 'utf8'), loadRegistry(repo), readJson(P(dir, 'meta.json')));
  writeJson(P(dir, 'reconcile.json'), r);
  status(dir, { stage: r.ok ? 'reconciled' : 'reconcile_failed', ok: r.ok, errors: r.errors, ignored_unknown: r.ignored_unknown, blank_assets: r.blank_assets || [], reconcile_warnings: r.warnings || [] });
  log(`reconcile：${r.ok ? 'OK' : 'FAIL'}（${r.errors.length} 錯誤，${r.warnings.length} 警告）`);
  return r;
}
// 5 build
async function cmdBuild(o) {
  const dir = need(o), repo = o.repo || DEFAULT_REPO;
  const rec = readJson(P(dir, 'reconcile.json'));
  if (!rec.ok && !o['ignore-reconcile']) throw new Error('reconcile 未通過，唔會 build');
  const meta = readJson(P(dir, 'meta.json')), parsed = readJson(P(dir, 'regex.json')), reg = loadRegistry(repo);
  const date = meta.uk_date;
  const html = fs.readFileSync(P(repo, 'index.html'), 'utf8'), dataRaw = fs.readFileSync(P(repo, 'data.json'), 'utf8'), data = JSON.parse(dataRaw);
  const baseSha = spawnSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const since = new Date(Date.parse(date + 'T00:00:00Z') - THRESHOLDS.kdVerifyDays * 86400000).toISOString().slice(0, 10);
  const kdVerify = verifyKdHistory(html, since, date);
  const hist = htmlHistory(html), byCk = new Map(parsed.assets.map(a => [a.ck, a]));
  const blankSet = new Set((rec.blank_assets || []).map(b => b.ck));
  const rows = reg.assets.map(a => {
    const p = byCk.get(a.ck);
    // 留空只限 reconcile 兩邊都確認唔齊／冇出現嘅資產（regex 本身唔會將唔齊嘅項目放入 assets）
    if (!p || blankSet.has(a.ck)) return { ck: a.ck, mag: '', brk: '', period: '' };
    const cells = hist(a.ck, date), period = periodString(p.period_type, p.day);
    const k = computeKdJl(cells, p.mag, p.brk, period);
    return { ck: a.ck, mag: p.mag, brk: p.brk, period, period_type: p.period_type, day: p.day, zj: p.zj, kd: k.kd, jl: k.jl, ref: k.ref, prev: cells[cells.length - 1] || null };
  });
  const { openMs, closeMs } = candleFor(meta.created_at_utc);
  if (!o['no-wait']) await waitForCandle(closeMs, THRESHOLDS.candleBufferMs, THRESHOLDS.maxCandleWaitMs, log);
  const withData = reg.assets.filter(a => byCk.has(a.ck));
  const pr = exists(P(dir, 'prices.json')) && o['reuse-prices'] ? readJson(P(dir, 'prices.json')) : await fetchPrices(withData, meta.created_at_utc);
  writeJson(P(dir, 'prices.json'), pr);
  const prices = pr.prices;
  const newHtml = buildNewHtml(html, date, rows, parsed.liquidity, ck => prices[ck] && prices[ck].display);
  const newData = patchDataJson(data, date, rows, parsed.liquidity, ck => prices[ck] && prices[ck].value);
  const validations = runValidations({ date, reg, rows, data, newData, html, newHtml, prices, kdVerify, rerun: !!o.rerun, dataRaw, hints: parsed.hints, hist });
  if (!o['no-recheck']) {                 // 魔方發文後會再改（12/15：15:08 發、15:14 改）：寫入前再讀一次，有改就擋
    try {
      const again = await fetchNotion(meta.notion_url);
      const same = again.lines.join('\n') + '\n' === fs.readFileSync(P(dir, 'raw.txt'), 'utf8');
      validations.push({ id: 'notion_unchanged', level: 'block', ok: same, detail: same ? 'Notion 原文冇再改（最後編輯 ' + again.meta.uk_edited_time + ' 英國時間）' : 'Notion 頁面喺 fetch 之後改過（最後編輯 ' + again.meta.uk_edited_time + '）：要重新 fetch + 抽取' });
    } catch (e) { validations.push({ id: 'notion_unchanged', level: 'block', ok: false, detail: '重讀 Notion 失敗：' + e.message }); }
  }
  const ok = validations.every(v => v.ok || v.level !== 'block');
  const outDir = P(dir, 'output');
  writeText(P(outDir, 'index.html'), newHtml);
  writeText(P(outDir, 'data.json'), JSON.stringify(newData, null, 2));
  writeJson(P(dir, 'rows.json'), rows);
  writeJson(P(dir, 'validation.json'), { ok, validations, kdVerify });
  let applied = false;
  if (ok && o.apply) { writeText(P(repo, 'index.html'), newHtml); writeText(P(repo, 'data.json'), JSON.stringify(newData, null, 2)); applied = true; }
  const kd_events = rows.filter(r => r.kd).map(r => ({ ck: r.ck, kd: r.kd, jl: r.jl, period: r.period, mag: r.mag, brk: r.brk, ref: r.ref, price: prices[r.ck] && prices[r.ck].display }));
  const period_switch = rows.filter(r => r.mag !== '' && r.prev && !r.prev.period.startsWith(r.period_type)).map(r => ({ ck: r.ck, from: r.prev.period, period: r.period }));
  const st = status(dir, {
    stage: ok ? (applied ? 'applied' : 'built_dry_run') : 'validation_failed', ok, applied, base_sha: baseSha, repo,
    uk_created_time: meta.uk_created_time, candle_uk: ukParts(openMs).time.slice(0, 5), candle_close_uk: ukParts(closeMs).time.slice(0, 5),
    asset_count: `${rows.filter(r => r.mag !== '').length}/${rows.length}`, kd_events, period_switch, zj: rows.filter(r => r.zj).map(r => r.ck),
    liq: parsed.liquidity, validations, errors: ok ? [] : ['驗證未通過'],
  });
  log(`build：${ok ? 'OK' : 'BLOCKED'}，${applied ? '已寫入 repo 工作目錄' : 'dry-run（輸出喺 ' + outDir + '）'}`);
  return st;
}
// 6 summary
function cmdSummary(o) {
  const dir = need(o), st = readJson(P(dir, 'status.json'));
  const md = renderSummary({ date: readJson(P(dir, 'meta.json')).uk_date, ...st, run_dir: dir });
  writeText(P(dir, st.ok ? 'summary.md' : 'alert.md'), md);
  process.stdout.write(md);
  return md;
}
// 7 commit（stub：只喺 --confirm-push + MAG_GITHUB_TOKEN 先會 push）
function cmdCommit(o) {
  const dir = need(o), st = readJson(P(dir, 'status.json'));
  if (!st.ok || !st.applied) throw new Error('未 build+apply 成功，唔會 commit');
  const sha = commitAndPush({ repo: st.repo, date: st.date, baseSha: st.base_sha, confirm: !!o['confirm-push'] });
  status(dir, { stage: 'committed', committed: true, commit_sha: sha });
  log('已 push：' + sha);
}
function cmdVerifyKd(o) {
  const repo = o.repo || DEFAULT_REPO, html = fs.readFileSync(P(repo, 'index.html'), 'utf8');
  const r = verifyKdHistory(html, o.since || '2026-09-01', o.until || '9999-12-31');
  console.log(JSON.stringify({ checked: r.checked, ok: r.ok, diffs: r.diffs }, null, 2));
}
function need(o) { const d = o['run-dir']; if (!d || !exists(P(d, 'meta.json'))) throw new Error('要 --run-dir（入面要有 meta.json）'); return d; }

// run：1 → 2 →（等 ai.json）→ 4 → 5 → 6 [→ 7]
async function cmdRun(o) {
  let dir = o['run-dir'];
  if (!dir || !exists(P(dir, 'meta.json'))) { dir = await cmdFetch(o); o['run-dir'] = dir; }
  if (!exists(P(dir, 'regex.json'))) cmdParse(o);
  const waitS = +(o.wait || 0), t0 = Date.now();
  while (!exists(P(dir, 'ai.json')) && Date.now() - t0 < waitS * 1000) await sleep(5000);
  if (!exists(P(dir, 'ai.json'))) {
    status(dir, { stage: 'awaiting_ai' });
    console.log(`AWAITING_AI run_dir=${dir}\n請按 automation/EXTRACT_PROMPT.md 讀 ${P(dir, 'raw.txt')}，寫 ${P(dir, 'ai.json')}，然後：node automation/mag.mjs run --run-dir ${dir}`);
    process.exit(10);
  }
  const r = cmdReconcile(o);
  if (!r.ok) { cmdSummary(o); process.exit(2); }
  if (o['dry-run'] === undefined) o['dry-run'] = !o.apply;
  const st = await cmdBuild(o);
  cmdSummary(o);
  if (!st.ok) process.exit(3);
  if (o.apply && o.commit) cmdCommit(o);
}

const o = args(process.argv.slice(2));
const cmd = o._[0];
const T = { fetch: cmdFetch, 'parse-regex': cmdParse, reconcile: cmdReconcile, build: cmdBuild, summary: cmdSummary, commit: cmdCommit, run: cmdRun, 'verify-kd': cmdVerifyKd };
if (!T[cmd]) { console.error('用法：node mag.mjs <fetch|parse-regex|reconcile|build|summary|commit|run|verify-kd> [選項]，詳見 README.md'); process.exit(64); }
Promise.resolve(T[cmd](o)).catch(e => { console.error('[mag] 錯誤：' + (e && e.message || e)); process.exit(1); });
