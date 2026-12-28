# Mag 抽取 JSON schema（schema_version 1）

`parse-regex`（`regex.json`）同 AI（`ai.json`）都要輸出呢個格式。`reconcile` 會逐項比較。

```jsonc
{
  "schema_version": 1,
  "producer": "ai",                       // "ai" 或 "regex"
  "post": {                               // 可選；有填就要同 meta.json 一致
    "notion_url": "https://….notion.site/…",
    "page_id": "437019fe-17e0-8097-9e5d-e5284c29eaf9",
    "uk_date": "2026-12-15"               // Notion 建立時間嘅英國日期
  },
  "assets": [{
    "ck": "coins|BTC",                    // 只可以用下面「ck 清單」入面嘅值
    "raw_name": "Btc",                    // 原文標的名稱（照抄）
    "mag": 580,                           // 场外指数，整數
    "brk": 34,                            // 爆破指数，整數，可以係負數
    "period_type": "退場期",              // "進場期" 或 "退場期"（繁體）
    "day": 64,                            // 第 N 天 / 第 N 月 嘅 N
    "period_unit": "天",                  // "天" 或 "月"
    "zj": false,                          // 該標的自己嗰幾行有冇「逼近」
    "source_text": "Btc  场外指数580场外退场期第64天\n爆破指数34"   // 原文連續行，逐字照抄，用 \n 分行
  }],
  "liquidity": {                          // 「流动性概况」；冇就 null
    "coins": { "BTC": 1.8, "ETH": -2 },   // 场内资金，單位：億美元（萬要除 10000）
    "net": -0.1,                          // 净资金（億）
    "inner": "流入", "outer": "流出",     // 场内／场外 流入或流出
    "dir": "相反",                        // 资金方向 相同／相反
    "raw": ["…原文行…"]
  },
  "unknown_items": [{                     // 有场外指数但唔喺 ck 清單嘅項目
    "name": "美国地产", "source_text": "…", "mag": 927, "brk": 155,
    "period_type": "進場期", "day": 37, "period_unit": "月", "reason": "名稱唔喺資產名單"
  }],
  "new_sections": [{ "heading": "…", "source_text": "…" }],  // 見 EXTRACT_PROMPT.md 嘅定義
  "hints": [{ "ck": "stocks|TSM", "source_text": "（上一个爆破关键点数据为场外703 爆破20）" }],
  "parse_warnings": [{ "type": "duplicate", "ck": "…", "source_text": "…" }]
}
```

## 唔齊或者冇出現嘅標的（Steve 2026-12-28）
原文漏咗某個標的嘅日數、mag 或 brk，或者成個標的冇出現：
- AI 將唔齊嘅項目放入 `assets`，缺嘅欄填 `null`，加 `"incomplete": true`，`source_text` 照抄。唔好補數。
- regex 會將已知但唔齊嘅標的放入 `incomplete_assets`，唔會放入 `assets`。
- reconcile：某個 ck 只有一邊有完整數據 → 擋（可能係單邊解析出錯）。兩邊都冇完整數據，而且原文段落本身都唔似有齊 mag、brk、日數 → 該格留空，出警告。
- 留空上限：多過 5 項，或者多過名單 10%（48 項即係 4 項）→ 成日擋。
- 留空寫法：`data.json` 冇該日 key；`index.html` 寫 `<td class="mt" data-d="日期"></td>`。唔計 KD。

## 驗證規則（reconcile）
- 兩邊完整項目嘅 ck 要對得上；每個完整 ck 嘅 mag／brk／period_type／day／zj 要一樣。唔齊／冇出現而且兩邊一致、數量唔超上限 → 留空，唔擋。
- 反幻覺：每個 asset 嘅 source_text（去除空白後）要係 Notion 原文（去除空白後）嘅子字串；mag、brk、day 要以獨立數字出現喺 source_text。
- liquidity 嘅 coins／net／inner／outer／dir 要一樣（`raw` 唔比較）。
- unknown_items 嘅 (mag, brk) 集合要一樣；唔喺 `config.mjs` IGNORED_UNKNOWN（而家：地產）嘅未識別項目 → 擋。
- new_sections 非空 → 擋；duplicate → 擋。

## ck 清單（內建 ASSETS + assets_extra.json，2026-12-15）
```
coins|BTC = BTC
coins|ETH = ETH
coins|BNB = BNB
coins|SOL = SOL
coins|DOGE = DOGE
coins|LTC = LTC
coins|SUI = SUI
coins|PEPE = PEPE
coins|HYPE = HYPE
coins|TRUMP = TRUMP
coins|PUMP = PUMP
coins|ZEC = ZEC
coins|UNI = UNI
coins|AAVE = AAVE
macro|NASDAQ_OTC = NASDAQ_OTC
macro|BTC_VEGA = BTC_VEGA
stocks|SPCX = SPCX
stocks|NVDA = NVDA
stocks|AAPL = AAPL
stocks|MSFT = MSFT
stocks|AMZN = AMZN
stocks|GOOG = GOOG
stocks|TSLA = TSLA
stocks|HOOD = HOOD
stocks|COIN = COIN
stocks|CIRCLE = CIRCLE
stocks|MU = MU
stocks|SNDK = SNDK
stocks|PLTR = PLTR
stocks|AAOI = AAOI
stocks|AXTI = AXTI
stocks|GLW = GLW
stocks|HYNIX = HYNIX
stocks|SAMSUNG = SAMSUNG
stocks|OPENAI = OPENAI
stocks|ANTHROPIC = ANTHROPIC
macro|CN_ASTOCK = CN_AShares
macro|CN_AI_ETF = CN_AI_ETF
macro|CN_ROBOT = CN_Robot
macro|CN_PCB = CN_PCB
macro|CN_MLCC = CN_MLCC
macro|CN_SEMICONDUCTOR = CN_Semi
commodities|GOLD = GOLD
commodities|SILVER = SILVER
commodities|OIL = OIL
commodities|COPPER = COPPER
commodities|PORK = PORK
stocks|TSM = TSM
```
