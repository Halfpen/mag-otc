// 由 mag_admin.html（commit 329f198）抽出嘅資產名單同別名；改動請同步 mag_admin.html。
// [ck, data 名, 顯示名, 交易對/代碼, 價格來源]
export const ASSETS = [
  ['coins|BTC',    'BTC',         'BTC',       'BTCUSDT',   'BINANCE'],
  ['coins|ETH',    'ETH',         'ETH',       'ETHUSDT',   'BINANCE'],
  ['coins|BNB',    'BNB',         'BNB',       'BNBUSDT',   'BINANCE'],
  ['coins|SOL',    'SOL',         'SOL',       'SOLUSDT',   'BINANCE'],
  ['coins|DOGE',   'DOGE',        'DOGE',      'DOGEUSDT',  'BINANCE'],
  ['coins|LTC',    'LTC',         'LTC',       'LTCUSDT',   'BINANCE'],
  ['coins|SUI',    'SUI',         'SUI',       'SUIUSDT',   'BINANCE'],
  ['coins|PEPE',   'PEPE',        'PEPE',      'PEPEUSDT',  'BINANCE'],
  ['coins|HYPE',   'HYPE',        'HYPE',      'HYPEUSDT',  'BYBIT'],
  ['coins|TRUMP',  'TRUMP',       'TRUMP',     'TRUMPUSDT', 'BINANCE'],
  ['coins|PUMP',   'PUMP',        'PUMP',      'PUMPUSDT',  'BINANCE'],
  ['coins|ZEC',    'ZEC',         'ZEC',       'ZECUSDT',   'BINANCE'],
  ['coins|UNI',    'UNI',         'UNI',       'UNIUSDT',   'BINANCE'],
  ['coins|AAVE',   'AAVE',        'AAVE',      'AAVEUSDT',  'BINANCE'],
  ['macro|NASDAQ_OTC',  'NASDAQ_OTC', 'NASDAQ_OTC','QQQUSDT',   'BYBIT_LINEAR'],
  ['macro|BTC_VEGA',    'BTC_VEGA',  'BTC_VEGA',  null,        'EMPTY'],
  ['stocks|SPCX',  'SPCX',   'SPCX',   'SPCXUSDT',  'BYBIT_LINEAR'],
  ['stocks|NVDA',  'NVDA',   'NVDA',   'NVDAUSDT',  'BYBIT_LINEAR'],
  ['stocks|AAPL',  'AAPL',   'AAPL',   'AAPLUSDT',  'BYBIT_LINEAR'],
  ['stocks|MSFT',  'MSFT',   'MSFT',   'MSFTUSDT',  'BYBIT_LINEAR'],
  ['stocks|AMZN',  'AMZN',   'AMZN',   'AMZNUSDT',  'BYBIT_LINEAR'],
  ['stocks|GOOG',  'GOOG',   'GOOG',   'GOOGLUSDT', 'BYBIT_LINEAR'],
  ['stocks|TSLA',  'TSLA',   'TSLA',   'TSLAUSDT',  'BYBIT_LINEAR'],
  ['stocks|HOOD',  'HOOD',   'HOOD',   'HOODUSDT',  'BYBIT_LINEAR'],
  ['stocks|COIN',  'COIN',   'COIN',   'COINUSDT',  'BYBIT_LINEAR'],
  ['stocks|CIRCLE','Circle', 'CIRCLE', 'CRCLUSDT',  'BYBIT_LINEAR'],
  ['stocks|MU',    'MU',     'MU',     'MUUSDT',    'BYBIT_LINEAR'],
  ['stocks|SNDK',  'SNDK',   'SNDK',   'SNDKUSDT',  'BYBIT_LINEAR'],
  ['stocks|PLTR',  'PLTR',   'PLTR',   'PLTRUSDT',  'BYBIT_LINEAR'],
  ['stocks|AAOI',  'AAOI',   'AAOI',   'AAOIUSDT',  'BYBIT_LINEAR'],
  ['stocks|AXTI',  'AXTI',   'AXTI',   'AXTIUSDT',  'BYBIT_LINEAR'],
  ['stocks|GLW',   'GLW',    'GLW',    'GLWUSDT',   'BYBIT_LINEAR'],
  ['stocks|HYNIX', 'SKHynix','HYNIX',  'SKHYNIXUSDT','BYBIT_LINEAR'],
  ['stocks|SAMSUNG',    'Samsung',    'SAMSUNG',    '005930.KS',     'YAHOO_KRW'],
  ['stocks|OPENAI',     'OpenAI',     'OPENAI',     'OPENAIUSDT',    'BYBIT_LINEAR'],
  ['stocks|ANTHROPIC',  'Anthropic',  'ANTHROPIC',  'ANTUSDT', 'BYBIT_LINEAR'],
  ['macro|CN_ASTOCK',       'CN_AShares',   'CN_AShares', null,'CN'],
  ['macro|CN_AI_ETF',       'CN_AI_ETF',    'CN_AI_ETF',  null,'CN'],
  ['macro|CN_ROBOT',        'CN_Robot_ETF', 'CN_Robot',   null,'CN'],
  ['macro|CN_PCB',          'CN_PCB',       'CN_PCB',     null,'CN'],
  ['macro|CN_MLCC',         'CN_MLCC',      'CN_MLCC',    null,'CN'],
  ['macro|CN_SEMICONDUCTOR','CN_Semi',      'CN_Semi',    null,'CN'],
  ['commodities|GOLD',   'XAU',   'GOLD',  'XAUUSDT', 'BYBIT_LINEAR'],
  ['commodities|SILVER', 'XAG',   'SILVER','XAGUSDT', 'BYBIT_LINEAR'],
  ['commodities|OIL',    'Brent', 'OIL',   'BZ=F',    'YAHOO'],
  ['commodities|COPPER', 'Copper','COPPER','HG=F',    'YAHOO'],
  ['commodities|PORK',   'Pork',  'PORK',  null,      'EMPTY'],  // 2026-12-15 Steve：國內生猪只記指數，冇價（唔再用 LE=F／HE=F）
];

export const NAME_TO_CK = {
  'BTC':'coins|BTC','比特币':'coins|BTC','Bitcoin':'coins|BTC',
  'ETH':'coins|ETH','以太坊':'coins|ETH','Ethereum':'coins|ETH',
  'BNB':'coins|BNB',
  'SOL':'coins|SOL','索拉纳':'coins|SOL','Solana':'coins|SOL',
  'DOGE':'coins|DOGE','狗狗币':'coins|DOGE',
  'LTC':'coins|LTC','莱特币':'coins|LTC','Litecoin':'coins|LTC',
  'SUI':'coins|SUI','PEPE':'coins|PEPE','HYPE':'coins|HYPE',
  'TRUMP':'coins|TRUMP','PUMP':'coins|PUMP','ZEC':'coins|ZEC','UNI':'coins|UNI','AAVE':'coins|AAVE',
  'NASDAQ_OTC':'macro|NASDAQ_OTC','纳斯达克OTC':'macro|NASDAQ_OTC',
  '纳斯达克':'macro|NASDAQ_OTC','NASDAQ':'macro|NASDAQ_OTC',
  'BTC_VEGA':'macro|BTC_VEGA','BTCVEGA':'macro|BTC_VEGA','比特币VEGA':'macro|BTC_VEGA',
  'SPCX':'stocks|SPCX',
  'NVDA':'stocks|NVDA','英伟达':'stocks|NVDA','Nvidia':'stocks|NVDA',
  'AAPL':'stocks|AAPL','苹果':'stocks|AAPL','Apple':'stocks|AAPL',
  'MSFT':'stocks|MSFT','微软':'stocks|MSFT','Microsoft':'stocks|MSFT',
  'AMZN':'stocks|AMZN','亚马逊':'stocks|AMZN','Amazon':'stocks|AMZN',
  'GOOG':'stocks|GOOG','谷歌':'stocks|GOOG','Google':'stocks|GOOG','GOOGL':'stocks|GOOG',
  'TSLA':'stocks|TSLA','特斯拉':'stocks|TSLA','Tesla':'stocks|TSLA',
  'HOOD':'stocks|HOOD','Robinhood':'stocks|HOOD',
  'COIN':'stocks|COIN','Coinbase':'stocks|COIN',
  'CIRCLE':'stocks|CIRCLE','Circle':'stocks|CIRCLE',
  'MU':'stocks|MU','Micron':'stocks|MU',
  'SNDK':'stocks|SNDK','SanDisk':'stocks|SNDK',
  'PLTR':'stocks|PLTR','Palantir':'stocks|PLTR',
  'AAOI':'stocks|AAOI','AXTI':'stocks|AXTI','GLW':'stocks|GLW','Corning':'stocks|GLW',
  'HYNIX':'stocks|HYNIX','SKHynix':'stocks|HYNIX','SK海力士':'stocks|HYNIX','海力士':'stocks|HYNIX',
  'SAMSUNG':'stocks|SAMSUNG','三星电子':'stocks|SAMSUNG','三星':'stocks|SAMSUNG','Samsung':'stocks|SAMSUNG',
  'OPENAI':'stocks|OPENAI','OpenAI':'stocks|OPENAI',
  'ANTHROPIC':'stocks|ANTHROPIC','Anthropic':'stocks|ANTHROPIC',
  'CN_ASTOCK':'macro|CN_ASTOCK','A股':'macro|CN_ASTOCK','中国A股':'macro|CN_ASTOCK',
  'CN_AI_ETF':'macro|CN_AI_ETF',
  'CN_ROBOT':'macro|CN_ROBOT','机器人ETF':'macro|CN_ROBOT','机器人':'macro|CN_ROBOT',
  'CN_PCB':'macro|CN_PCB','PCB':'macro|CN_PCB',
  'CN_MLCC':'macro|CN_MLCC','MLCC':'macro|CN_MLCC',
  'CN_SEMICONDUCTOR':'macro|CN_SEMICONDUCTOR','CN_Semi':'macro|CN_SEMICONDUCTOR',
  '半导体ETF':'macro|CN_SEMICONDUCTOR','半导体':'macro|CN_SEMICONDUCTOR',
  '人工智能':'macro|CN_AI_ETF',   // 国内人工智能etf
  'GOLD':'commodities|GOLD','XAU':'commodities|GOLD','黄金':'commodities|GOLD',
  'SILVER':'commodities|SILVER','XAG':'commodities|SILVER','白银':'commodities|SILVER',
  'OIL':'commodities|OIL','Brent':'commodities|OIL','原油':'commodities|OIL',
  '布伦特':'commodities|OIL','布倫特':'commodities|OIL',
  'COPPER':'commodities|COPPER','铜':'commodities|COPPER','銅':'commodities|COPPER',
  'PORK':'commodities|PORK','猪肉':'commodities|PORK','豬肉':'commodities|PORK',
  '生猪':'commodities|PORK',       // 国内生猪
  '纳指':'macro|NASDAQ_OTC','美股纳指':'macro|NASDAQ_OTC',  // 美股纳指OTC
};

// 唔追蹤、可以安全略過嘅「未識別」項目（月更地產週期）。命中 name 或 source_text。
export const IGNORED_UNKNOWN = [
  { pattern: /地产|地產/, reason: '美國／中國地產：月更大週期，網站冇追蹤' },
];

// 驗證門檻（2025-06 起歷史：|Δmag| p99=363、p99.9=827；|Δbrk| p99=199、p99.9=344）
export const THRESHOLDS = {
  maxMagJump: 600,      // 超過即擋
  maxBrkJump: 300,
  kdVerifyDays: 30,     // build 時用最近 N 日歷史驗證 KD 移植
  candleBufferMs: 20000,// 5 分鐘 K 線收市後再等 20 秒先抓價
  maxCandleWaitMs: 7 * 60 * 1000,
  maxBlankAssets: 5,    // 留空資產多過 5 項 → 擋（Steve 2026-12-28：漏數據可以留空該格，其他照更新）
  maxBlankRatio: 0.10,  // 或者多過名單 10% → 擋
};

// 已知版面分區（新分區由 AI 判斷；見 EXTRACT_PROMPT.md）
export const KNOWN_SECTIONS = ['主要幣種（Btc…Aave）', '期权波动率（比特币Vega交易）', '流动性概况／日内短线情况', '每日提醒', '问答', '今日潜力观察', '昨日复盘', '期权调参', '大宗$美股区（$$ 新上线、【Ai存储】、【Ai 光模块】、【Ai 应用】、其他）', '国内 ETF／A股指数', '黄金/白银/铜/国内生猪/布伦特原油', '地产（月更）', '内参／联系方式', '全新远期价值板块（远期谢林点）', '新人可看各板块介绍', '各板块介绍'];

