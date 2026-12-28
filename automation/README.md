# Mag 自動更新（automation/）

由魔方 Notion 連結到更新 `index.html` + `data.json`，取代 `mag_admin.html` 嘅人手流程。只需要 Node ≥ 20，冇第三方依賴，喺任何 Linux（box、umbrel、Mac）都行到；唔一定要 GitHub Actions。

## 流程
| 階段 | 指令 | 輸出（運行資料夾 `runs/<英國日期>_<page8>/`） |
|---|---|---|
| 1 fetch | `node automation/mag.mjs fetch --url <notion.site 連結>` | `raw.txt` `meta.json` `blocks.json` |
| 2 parse-regex | `… parse-regex --run-dir D` | `regex.json`（mag_admin 解析器移植） |
| 3 AI 抽取 | 按 `EXTRACT_PROMPT.md` 寫 | `ai.json`（格式見 `SCHEMA.md`） |
| 4 reconcile | `… reconcile --run-dir D` | `reconcile.json`；任何唔一致 → 擋 |
| 5 build | `… build --run-dir D [--apply] [--rerun]` | `prices.json` `rows.json` `validation.json` `output/index.html` `output/data.json` |
| 6 summary | `… summary --run-dir D` | `summary.md`（成功）或 `alert.md`（失敗） |
| 7 commit | `… commit --run-dir D --confirm-push`（要 `MAG_GITHUB_TOKEN`） | push 去 Halfpen/mag-otc main |

一條龍：`node automation/mag.mjs run --url <連結>`
- 預設 dry-run：只寫 `output/`，唔改 repo。`--apply` 先寫入 repo 工作目錄；`--apply --commit --confirm-push` 先會 push。
- 未有 `ai.json` 時 exit 10（AWAITING_AI）；AI 寫好之後 `run --run-dir D` 會由 reconcile 繼續。`--wait 600` 可以原地等。
- exit code：0 成功／2 reconcile 失敗／3 驗證失敗／10 等 AI／1 其他錯誤。
- 選項：`--repo`（預設 automation 上一層）、`--runs-root`（預設 repo 隔籬嘅 `runs/`，或 `MAG_RUNS_DIR`）、`--no-wait`（唔等 K 線收市）、`--reuse-prices`、`--no-recheck`（唔再讀 Notion）。
- `node automation/mag.mjs verify-kd --since 2026-09-01`：用 index.html 已存 KD 驗證移植。

## 規則（Steve 2026-12-15 決定）
- 價格 = 包含 Notion 建立時間嗰支 5 分鐘 K 線嘅收市價（open = floor(created, 5m)）；build 會等到收市後 20 秒。
  - 幣：Binance 5m klines（HYPE 用 Bybit spot）；美股、NASDAQ_OTC、金銀：Bybit linear 5m kline；原油／銅／三星：Yahoo 5m chart（休市時用之前最後一支 5m 收市，標 `last_before`）。CN_* 寫 `---`；BTC_VEGA 同 PORK（國內生猪，Steve 決定只記指數）留空，唔會觸發 prices_missing。
  - 冇價只係提示，唔擋。
- 任何唔一致、未識別標的（地產月更除外，見 `config.mjs` IGNORED_UNKNOWN）、新分區、驗證失敗 → 乜都唔寫，出 alert。
- 漏數據留空（Steve 2026-12-28）：魔方原文漏咗某個標的嘅日數／mag／brk，或者冇寫該標的，而 regex 同 AI 兩邊都冇抽到完整數據，就留空該格，其他資產照更新。`summary.md` 最頂會列出留空資產同原因。只有一邊抽到完整數據、原文其實有齊數、或者留空多過 5 項／名單 10% → 照舊擋。
- `summary.md`：轉期 D1 列喺「轉期（D1）」，同一行附 KD／JL、mag、brk、價、參考 mag；「KD 事件」唔再重複列出轉期 D1。

## 驗證（validation.json）
擋（block）：`date_new`（新日期；同日要 `--rerun`）、`asset_count`（內建 47 + assets_extra.json 全部有數；留空數量喺上限之內就降做 warn）、`asset_rows_exist`、`d_continuity`（同期 D 數 +1…+相隔日數+1；轉期 D ≤ 相隔日數+1）、`jump_threshold`（|Δmag|>600、|Δbrk|>300）、`html_data_consistency`、`diff_only_new_day`、`notion_unchanged`（寫入前再讀 Notion，有改就擋）。
提示（warn）：`kd_history_verify`（最近 30 日）、`prices_missing`、`prices_not_exact_candle`、`data_json_format`、`hint_keypoint`、`first_cell`。

## 同 mag_admin.html 嘅分別
1. 一次過寫數據同價格（admin 分兩次 commit）。
2. 重跑同一日：data.json 係「覆蓋」（admin 係合併，會留低舊欄位，例如 12/15 MU 第一輪嘅 `zj: true`）；刪格連縮排一齊刪（admin 會留低空白行）。
3. PORK 唔再抓價（舊 admin 用 LE=F，係美國活牛期貨，同國內生猪無關）。
4. 降級舊 th.today 直接按 class 降級（舊 admin 用 "08/24" 搵 "8/24"，2026-08-24 起失效）。

## 已知問題
- （已修）`th.today` bug：repo 曾累積 92 個 `th class="today"`，已用獨立 commit 清走；automation 同 mag_admin.html 嘅降級邏輯都已修正。
- KD 移植對 2026-09-01 起歷史 3987/3990 一致；3 格（AAVE 10/02、OPENAI/ANTHROPIC 09/16）網站冇標 KD 但規則會標，相信係當時人手處理。
