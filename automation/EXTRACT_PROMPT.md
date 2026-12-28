# EXTRACT_PROMPT：由魔方 Notion 原文抽取 ai.json

你會收到一個運行資料夾（`runs/<日期>_<page>/`），入面有：
- `raw.txt`：Notion 頁面原文（一行一段，由 `fetch` 生成）
- `meta.json`：發文時間、英國日期

你嘅工作：**只係**讀 `raw.txt`，按 `automation/SCHEMA.md` 寫 `ai.json` 到同一個資料夾。唔好上網、唔好開其他檔案、唔好睇 `regex.json`（要獨立抽取，先可以對賬）。

## 規則
1. **數字照抄，絕對唔好更正。** 原文寫「爆破指3」就係 3；寫「进场期第37月」就係 day 37、period_unit "月"。原文明顯錯字都照抄，有懷疑就寫入 `parse_warnings`（`{"type":"suspect","ck":…,"note":…}`），唔好改數。
2. **source_text 逐字照抄原文連續行**（由標的名稱嗰行到最後一行數據：场外指数／爆破指数／进退场期／逼近），用 `\n` 分行。唔好加字、刪字、轉繁簡、改標點；空白可以照原文。
3. **ck 對照**：只可以用 SCHEMA.md「ck 清單」。常見對照：
   - 美股纳指 OTC → macro|NASDAQ_OTC；期权波动率（比特币Vega交易）→ macro|BTC_VEGA
   - 海力士 → stocks|HYNIX；三星电子 → stocks|SAMSUNG；Openai → stocks|OPENAI；circle → stocks|CIRCLE；goog → stocks|GOOG
   - 国内人工智能etf → macro|CN_AI_ETF；国内机器人etf → macro|CN_ROBOT；国内PCB → macro|CN_PCB；国内MLCC → macro|CN_MLCC；国内半导体 → macro|CN_SEMICONDUCTOR；A股指数 → macro|CN_ASTOCK
   - 黄金 Xau → commodities|GOLD；白银 Xag → commodities|SILVER；铜 → commodities|COPPER；国内生猪 → commodities|PORK；布伦特原油 → commodities|OIL
   - `$Trump` → coins|TRUMP
4. **period**：「进场／進場」→ "進場期"；「退场／退場」→ "退場期"。「场外退场66天」「退场期53天」都係 day 66／53。
5. **zj**：只睇該標的自己嗰幾行（source_text）有冇「逼近」。
6a. **原文漏數據唔好估。** 如果某個 ck 清單入面嘅標的出現咗，但缺場外指數、爆破指數、進／退場期或者日數（例如「场外进场期第天」），照樣放入 `assets`，缺嗰欄填 `null`，並加 `"incomplete": true`。`source_text` 仍然逐字照抄。**絕對唔好**用前後日、其他標的或者自己推算去補數。如果標的成個冇出現，就唔好放入 `assets`，亦唔好作一個項目。兩邊都確認唔齊或者冇出現，而且數量唔多，先會留空該格；只有一邊唔齊就會擋。
6. **每個標的只出一次。** 同一標的出現兩次而兩次都有數 → 加 `parse_warnings` duplicate。只有名稱冇數字嘅行（例如「$$ 新上线 / TSM 台积电…」介紹行、「远期谢林点」清單）**唔係**數據，唔好當 asset。
7. **unknown_items**：有「场外指数」數字但標的唔喺 ck 清單（例如「美国地产」「中国地产」，或者冇名嘅一組）→ 放入 unknown_items，name 用最接近嘅標題行。唔好硬塞去相似 ck。
8. **hints**：「上一个爆破关键点数据为场外N 爆破M」呢類行 → hints，ck 填佢所屬標的。
9. **liquidity**：由「流动性概况」段抽 场内资金（BTC／ETH／SOL…，億；「万」要除 10000）、净资金、场内／场外 流入流出、资金方向 相同／相反。冇就 null。
10. **new_sections**：只要出現以下情況就要報（會令自動寫入停止，交人手處理）：
    - 一個新標題／分區入面有场外指数、爆破指数、进退场期或其他**結構化數字**，而唔屬於下面已知分區；
    - 已知數據分區嘅格式明顯改咗（例如改用表格、欄位名改咗、多咗新指標欄）；
    - 新增咗另一套指數（例如「场内指数」「新爆破指标」）。
    純文字評論、問答、提醒、宣傳、教學文字**唔使報**。
    已知分區（2026-12-15 版面）：主要幣種（Btc…Aave）、期权波动率、流动性概况／日内短线情况、每日提醒、问答、今日潜力观察、昨日复盘、期权调参、大宗$美股区（$$ 新上线、【Ai存储】、【Ai 光模块】、【Ai 应用】、其他）、国内 ETF／A股指数、黄金/白银/铜/国内生猪/地产（月更）/布伦特原油、内参、全新远期价值板块（远期谢林点）、新人可看各板块介绍、各板块介绍。
11. 寫完之後檢查：asset 數目（2026-12-15 係 48）、每個 source_text 都可以喺 raw.txt 搵到。

## 輸出
只寫 `ai.json`（UTF-8，合法 JSON，`"schema_version": 1, "producer": "ai"`），然後行：
`node automation/mag.mjs run --run-dir <運行資料夾>`
