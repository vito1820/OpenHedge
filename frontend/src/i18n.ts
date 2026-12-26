import type { Lang } from './types'

export const UI_TEXT = {
  'zh-TW': {
    navPortfolio: '投資組合',
    navRivals: '機構・內幕・國會',
    navBuilder: '多腿工坊',
    navMarkets: '全球行情',
    btnSearch: '搜尋',
    btnDataFeeds: '數據源 Key',
    btnAgents: '接入 Agent',
    btnModel: '模型設定',
    themeDark: '夜間',
    themeLight: '日間',
    btnRunEpoch: '執行分倉撮合',
    btnRunning: '撮合中...',
    todayGain: '今日損益',
    periodGain: '區間損益',
    backToFund: '← 返回母基金總淨值',
    buyingPower: '可用購買力',
    netBeta: '組合淨 Beta',
    darkPoolCross: '內部零滑點對沖',
    activeBooks: '在途多腿部位',
    savedFeeSub: '累計節省點差與手續費',
    longShortSub: '多空敞口',
    omsArmedSub: '自動止盈止損託管中',
    mandateTitle: '基金流派',
    podsTitle: '旗下 AI 策略席位',
    podsCountSuffix: '個席位運作中',
    openBooksTitle: '持有中的多腿組合',
    activityTitle: '內部暗池撮合與成交紀錄',
    followBtn: '跟單',
    fadeBtn: '反買',
    inspectBtn: '意圖',
    closeBtn: '平倉',
    posterBtn: '戰報圖',
    vsRivalPrefix: '對標',
    savedPrefix: '省',
    // Sticky Order Ticket
    ticketTabSmart: 'AI 智能對沖',
    ticketTabCustom: '自組多腿',
    smartPlaceholder: '輸入看法或擔憂，例：看好英偉達但怕美股崩盤...',
    smartSolveBtn: '生成對沖方案',
    smartSolving: '計算配比中...',
    amountLabel: '投入金額 (USD)',
    crashCompareLabel: '極端崩盤回撤保護',
    nakedLabel: '散戶裸買',
    shieldedLabel: '對沖保護後',
    placeOrderBtn: '一鍵下單對沖組合',
    editInBuilderBtn: '在多腿工坊微調 →',
    watchlistTitle: '24/7 全天候觀察清單',
    fundingApr: '年化費率',
    // Rivals & Intent
    rivalsHeader: '機構 13F・高管內幕・國會山情報中心',
    rivalsSub: '實時聚合國會議員披露、SEC Form 4 非計畫高管交易與頂級 13F 對沖基金持倉，提煉隱含意圖並一鍵配平零 Beta 對沖跟單',
    smartFeedTitle: '機構・高管內幕・國會山最新動向與隱含價值',
    shadowBenchTitle: '六大機構與鏈上影子基準組合 (點擊解碼)',
    catAll: '全部情報',
    catCongress: '國會山議員',
    catInsider: '高管內幕 Form 4',
    cat13f: '13F 對沖基金',
    catWhale: '巨鯨與鏈上',
    impliedBadge: '隱含價值',
    hedgedCopyBtn: '對沖跟單',
    loadTicketBtn: '載入下單卡',
    viewAllSmartBtn: '查看全部情報 →',
    dataFeedsBtn: '配置數據源 (Cuebook / Quiver / UW)',
    dataModalTitle: '聰明錢與另類數據源接入中心',
    dataModalSub: '內建 13 路免費公共數據與 SEC Form 4 實時 XML 解析；接入專業數據源可解鎖全量 13F、非計畫內幕、國會山與期權暗池流',
    freeBaselineActive: '內建 13 路免 Key 實時數據 + SEC EDGAR Form 4 原生解析已啟用',
    crowdingLabel: '擁擠度',
    return30d: '近30日',
    dropTitle: '拖入 CSV / JSON 持倉檔案，或點擊上傳',
    dropSub: '支援 13F 機構持倉、鏈上錢包紀錄或直接貼上代碼與比例',
    decodeBtn: '推斷交易意圖',
    intentThesisTitle: '推斷戰略意圖',
    intentVulnTitle: '對手盤軟肋與風險盲區',
    recommendedBadge: '首選方案',
    actionFollow: '直接跟單複製',
    actionFade: '反向狙擊對手盤',
    actionEvolve: '剝離盲區・演化新組合',
    executePlaybookBtn: '立即執行 ($35,000)',
    customizeBtn: '微調權重',
    // Builder / Combo Studio
    builderHeader: '多腿合成組合工坊',
    builderSub: '跨 24/7 美股永續、加密永續、美股現貨與預測市場自由拖拽配比，一鍵配平零大盤 Beta',
    solveBetaZero: '一鍵零 Beta (β=0)',
    solveRiskParity: '波動率風險平價',
    comboNameLabel: '組合名稱',
    thesisLabel: '策略邏輯備註',
    tpLabel: '自動止盈 (+%)',
    slLabel: '自動止損 (−%)',
    deployComboBtn: '建立多腿部位',
    invertComboBtn: '全腿反向建倉',
    twapBtn: '5 筆 TWAP 拆單',
    stressHeader: '歷史淨值回測與四大宏觀危機壓力測試',
    sharpeLabel: '夏普 / 索提諾',
    maxDdLabel: '最大回撤',
    varLabel: '95% 日度風險值',
    carryLabel: '淨資金費率收益',
    orderbookHeader: 'Hyperliquid 實時 L2 訂單簿深度',
    bidsLabel: '買盤深度',
    asksLabel: '賣盤深度',
    // Markets (13 Free Feeds)
    marketsHeader: '全球 13 路免費實時數據矩陣',
    marketsSub: '零 API Key 開箱即用：涵蓋 24/7 美股永續、跨所費率套利、恐慌指數、全球匯率、預測市場與 SEC 披露',
    vixRatesTitle: 'VIX 恐慌指數 / 美債 10Y',
    fxCarryTitle: '美元兌日圓 (套息指標)',
    fearGreedTitle: '加密市場恐懼與貪婪',
    stablecoinTitle: '全球穩定幣總市值',
    xyzPerpsTitle: '24/7 美股與黃金永續合約 (Hyperliquid)',
    cexArbTitle: '跨交易所資金費率套利 (OKX vs Hyperliquid)',
    eventsTitle: 'Polymarket 與 Kalshi 宏觀事件賠率',
    filingsTitle: 'SEC EDGAR 最新披露與市場快訊',
    pairTradeBtn: '配對對沖',
  },
  'zh-CN': {
    navPortfolio: '投资组合',
    navRivals: '机构・内幕・国会',
    navBuilder: '多腿工坊',
    navMarkets: '全球行情',
    btnSearch: '搜索',
    btnDataFeeds: '数据源 Key',
    btnAgents: '接入 Agent',
    btnModel: '模型设置',
    themeDark: '夜间',
    themeLight: '日间',
    btnRunEpoch: '执行分仓撮合',
    btnRunning: '撮合中...',
    todayGain: '今日盈亏',
    periodGain: '区间盈亏',
    backToFund: '← 返回母基金总净值',
    buyingPower: '可用购买力',
    netBeta: '组合净 Beta',
    darkPoolCross: '内部零滑点对冲',
    activeBooks: '在途多腿仓位',
    savedFeeSub: '累计节省点差与手续费',
    longShortSub: '多空敞口',
    omsArmedSub: '自动止盈止损托管中',
    mandateTitle: '基金流派',
    podsTitle: '旗下 AI 策略席位',
    podsCountSuffix: '个席位运行中',
    openBooksTitle: '持有中的多腿组合',
    activityTitle: '内部暗池撮合与成交记录',
    followBtn: '跟单',
    fadeBtn: '反买',
    inspectBtn: '意图',
    closeBtn: '平仓',
    posterBtn: '战报图',
    vsRivalPrefix: '对标',
    savedPrefix: '省',
    ticketTabSmart: 'AI 智能对冲',
    ticketTabCustom: '自组多腿',
    smartPlaceholder: '输入看法或担忧，例：看好英伟达但怕美股崩盘...',
    smartSolveBtn: '生成对冲方案',
    smartSolving: '计算配比中...',
    amountLabel: '投入金额 (USD)',
    crashCompareLabel: '极端崩盘回撤保护',
    nakedLabel: '散户裸买',
    shieldedLabel: '对冲保护后',
    placeOrderBtn: '一键下单对冲组合',
    editInBuilderBtn: '在多腿工坊微调 →',
    watchlistTitle: '24/7 全天候观察列表',
    fundingApr: '年化费率',
    rivalsHeader: '机构 13F・高管内幕・国会山情报中心',
    rivalsSub: '实时聚合国会议员披露、SEC Form 4 非计划高管交易与顶级 13F 对冲基金持仓，提炼隐含意图并一键配平零 Beta 对冲跟单',
    smartFeedTitle: '机构・高管内幕・国会山最新动向与隐含价值',
    shadowBenchTitle: '六大机构与链上影子基准组合 (点击解码)',
    catAll: '全部情报',
    catCongress: '国会山议员',
    catInsider: '高管内幕 Form 4',
    cat13f: '13F 对冲基金',
    catWhale: '巨鲸与链上',
    impliedBadge: '隐含价值',
    hedgedCopyBtn: '对冲跟单',
    loadTicketBtn: '载入下单卡',
    viewAllSmartBtn: '查看全部情报 →',
    dataFeedsBtn: '配置数据源 (Cuebook / Quiver / UW)',
    dataModalTitle: '聪明钱与另类数据源接入中心',
    dataModalSub: '内置 13 路免费公共数据与 SEC Form 4 实时 XML 解析；接入专业数据源可解锁全量 13F、非计划内幕、国会山与期权暗池流',
    freeBaselineActive: '内置 13 路免 Key 实时数据 + SEC EDGAR Form 4 原生解析已启用',
    crowdingLabel: '拥挤度',
    return30d: '近30日',
    dropTitle: '拖入 CSV / JSON 持仓文件，或点击上传',
    dropSub: '支持 13F 机构持仓、链上钱包记录或直接粘贴代码与比例',
    decodeBtn: '推断交易意图',
    intentThesisTitle: '推断战略意图',
    intentVulnTitle: '对手盘软肋与风险盲区',
    recommendedBadge: '首选方案',
    actionFollow: '直接跟单复制',
    actionFade: '反向狙击对手盘',
    actionEvolve: '剥离盲区・演化新组合',
    executePlaybookBtn: '立即执行 ($35,000)',
    customizeBtn: '微调权重',
    builderHeader: '多腿合成组合工坊',
    builderSub: '跨 24/7 美股永续、加密永续、美股现货与预测市场自由拖拽配比，一键配平零大盘 Beta',
    solveBetaZero: '一键零 Beta (β=0)',
    solveRiskParity: '波动率风险平价',
    comboNameLabel: '组合名称',
    thesisLabel: '策略逻辑备注',
    tpLabel: '自动止盈 (+%)',
    slLabel: '自动止损 (−%)',
    deployComboBtn: '建立多腿仓位',
    invertComboBtn: '全腿反向建仓',
    twapBtn: '5 笔 TWAP 拆单',
    stressHeader: '历史净值回测与四大宏观危机压力测试',
    sharpeLabel: '夏普 / 索提诺',
    maxDdLabel: '最大回撤',
    varLabel: '95% 日度风险值',
    carryLabel: '净资金费率收益',
    orderbookHeader: 'Hyperliquid 实时 L2 订单簿深度',
    bidsLabel: '买盘深度',
    asksLabel: '卖盘深度',
    marketsHeader: '全球 13 路免费实时数据矩阵',
    marketsSub: '零 API Key 开箱即用：涵盖 24/7 美股永续、跨所费率套利、恐慌指数、全球汇率、预测市场与 SEC 披露',
    vixRatesTitle: 'VIX 恐慌指数 / 美债 10Y',
    fxCarryTitle: '美元兑日元 (套息指标)',
    fearGreedTitle: '加密市场恐惧与贪婪',
    stablecoinTitle: '全球稳定币总市值',
    xyzPerpsTitle: '24/7 美股与黄金永续合约 (Hyperliquid)',
    cexArbTitle: '跨交易所资金费率套利 (OKX vs Hyperliquid)',
    eventsTitle: 'Polymarket 与 Kalshi 宏观事件赔率',
    filingsTitle: 'SEC EDGAR 最新披露与市场快讯',
    pairTradeBtn: '配对对冲',
  },
  en: {
    navPortfolio: 'Portfolio',
    navRivals: '13F · Insiders · Congress',
    navBuilder: 'Combo Builder',
    navMarkets: 'Markets',
    btnSearch: 'Search',
    btnDataFeeds: 'Data Feeds',
    btnAgents: 'Connect Agent',
    btnModel: 'LLM Key',
    themeDark: 'Dark',
    themeLight: 'Light',
    btnRunEpoch: 'Rebalance Pods',
    btnRunning: 'Rebalancing...',
    todayGain: 'Today',
    periodGain: 'Period change',
    backToFund: '← Back to Master Portfolio',
    buyingPower: 'Buying Power',
    netBeta: 'Portfolio Net Beta',
    darkPoolCross: '0-bps Internal Cross',
    activeBooks: 'Active Combos',
    savedFeeSub: 'Spread & fees saved',
    longShortSub: 'Long / Short',
    omsArmedSub: 'Automated TP/SL active',
    mandateTitle: 'Mandate',
    podsTitle: 'Competing AI Strategy Pods',
    podsCountSuffix: 'active pods',
    openBooksTitle: 'Open Multi-Leg Positions',
    activityTitle: 'Internal Crossing & Trade Activity',
    followBtn: 'Copy',
    fadeBtn: 'Fade',
    inspectBtn: 'Intent',
    closeBtn: 'Close',
    posterBtn: 'Card',
    vsRivalPrefix: 'vs',
    savedPrefix: 'Saved',
    ticketTabSmart: 'Smart Hedge',
    ticketTabCustom: 'Multi-Leg',
    smartPlaceholder: 'Describe your view (e.g. Bullish NVDA, protect against crash)...',
    smartSolveBtn: 'Build Hedged Combo',
    smartSolving: 'Structuring...',
    amountLabel: 'Amount (USD)',
    crashCompareLabel: 'Crash Stress Protection',
    nakedLabel: 'Unhedged',
    shieldedLabel: 'Hedged Combo',
    placeOrderBtn: 'Place Hedged Order',
    editInBuilderBtn: 'Customize in Builder →',
    watchlistTitle: '24/7 Perps Watchlist',
    fundingApr: 'Funding APR',
    rivalsHeader: '13F Funds · Form-4 Insiders · Capitol Hill Hub',
    rivalsSub: 'Track US Congress disclosures, non-plan Form 4 executive trades, and tier-1 13F hedge funds—extract implied edge and deploy zero-beta hedged copies',
    smartFeedTitle: 'Live 13F · Corporate Insiders · Capitol Hill Signals & Implied Edge',
    shadowBenchTitle: 'Tracked Institutional & On-Chain Shadow Books',
    catAll: 'All Signals',
    catCongress: 'Capitol Hill',
    catInsider: 'Form 4 Insiders',
    cat13f: '13F Hedge Funds',
    catWhale: 'Whales & Flow',
    impliedBadge: 'Implied Edge',
    hedgedCopyBtn: 'Hedged Copy',
    loadTicketBtn: 'Load Ticket',
    viewAllSmartBtn: 'View All Signals →',
    dataFeedsBtn: 'Data Providers (Cuebook / Quiver / UW)',
    dataModalTitle: 'Smart-Money & Alternative Data Connectors',
    dataModalSub: '13 zero-key live feeds + SEC Form 4 XML parser run out-of-the-box. Connect Cuebook (#1 all-in-one) or modular alt-data APIs to unlock deep institutional coverage.',
    freeBaselineActive: '13 Zero-Key Public Feeds + Live SEC Form 4 XML Parser Active',
    crowdingLabel: 'Crowding',
    return30d: '30D Return',
    dropTitle: 'Drop 13F, wallet, or trader CSV / JSON file here',
    dropSub: 'Supports SEC 13F tables, wallet exports, or plain ticker weights',
    decodeBtn: 'Decode Intent',
    intentThesisTitle: 'Inferred Strategic Thesis',
    intentVulnTitle: 'Crowding & Structural Vulnerability',
    recommendedBadge: 'Recommended',
    actionFollow: 'Copy Exact Weights',
    actionFade: 'Fade / Counter-Hunt',
    actionEvolve: 'Evolve Zero-Beta Combo',
    executePlaybookBtn: 'Execute ($35,000)',
    customizeBtn: 'Edit Weights',
    builderHeader: 'Multi-Leg Combo Builder',
    builderSub: 'Combine 24/7 Equity Perps, Crypto Perps, US Stocks & Polymarket legs with 1-tap Beta=0 optimization',
    solveBetaZero: 'Solve Beta = 0',
    solveRiskParity: 'Risk Parity',
    comboNameLabel: 'Combo Name',
    thesisLabel: 'Strategy Note',
    tpLabel: 'Take-Profit (+%)',
    slLabel: 'Stop-Loss (−%)',
    deployComboBtn: 'Place Multi-Leg Order',
    invertComboBtn: 'Place Inverted Order',
    twapBtn: '5-Slice TWAP',
    stressHeader: 'Historical Backtest & Macro Crash Stress Tests',
    sharpeLabel: 'Sharpe / Sortino',
    maxDdLabel: 'Max Drawdown',
    varLabel: '95% Daily VaR',
    carryLabel: 'Net Funding APR',
    orderbookHeader: 'Hyperliquid Live L2 Depth',
    bidsLabel: 'Bids',
    asksLabel: 'Asks',
    marketsHeader: '13-Source Live Market Matrix',
    marketsSub: 'Zero API keys required: 24/7 Equity Perps, CEX-DEX Funding Arb, VIX/Rates, Global FX, Event Odds & SEC Filings',
    vixRatesTitle: 'CBOE VIX / US 10Y',
    fxCarryTitle: 'USD / JPY Carry',
    fearGreedTitle: 'Crypto Fear & Greed',
    stablecoinTitle: 'Global Stablecoins',
    xyzPerpsTitle: '24/7 Equity & Gold Perpetuals (Hyperliquid)',
    cexArbTitle: 'Cross-Exchange Funding Arb (OKX vs Hyperliquid)',
    eventsTitle: 'Polymarket & Kalshi Event Probabilities',
    filingsTitle: 'SEC EDGAR Filings & Live Headlines',
    pairTradeBtn: 'Hedge Pair',
  },
} as const

export function t(lang: Lang, key: keyof typeof UI_TEXT['en']): string {
  return UI_TEXT[lang][key]
}

const POD_LOCALIZATION: Record<string, Record<Lang, { name: string; style: string; desc: string }>> = {
  'pod-silicon-dispersion': {
    'zh-TW': {
      name: 'AI 算力多空剝離席位',
      style: '24/7 美股永續多空對沖',
      desc: '做多前沿算力龍頭 (NVDA / PLTR)，同時做空傳統晶片與納指 100 永續以剝離大盤系統性波動。',
    },
    'zh-CN': {
      name: 'AI 算力多空剥离席位',
      style: '24/7 美股永续多空对冲',
      desc: '做多前沿算力龙头 (NVDA / PLTR)，同时做空传统芯片与纳指 100 永续以剥离大盘系统性波动。',
    },
    en: {
      name: 'Silicon Dispersion Pod',
      style: '24/7 Equity Perp Long/Short',
      desc: 'Isolates frontier AI compute winners while shorting legacy silicon and Nasdaq-100 market beta.',
    },
  },
  'pod-funding-carry': {
    'zh-TW': {
      name: '永續資金費率套利席位',
      style: 'Delta 中性費率收割',
      desc: '全天候捕捉負費率合約做多、高正費率擁擠合約做空，穩定收割每小時資金費率利差。',
    },
    'zh-CN': {
      name: '永续资金费率套利席位',
      style: 'Delta 中性费率收割',
      desc: '全天候捕捉负费率合约做多、高正费率拥挤合约做空，稳定收割每小时资金费率利差。',
    },
    en: {
      name: 'Perp Funding Harvester',
      style: 'Delta-Neutral Carry & Basis',
      desc: 'Longs deeply negative-funding perps against overcrowded positive-funding shorts for hourly carry.',
    },
  },
  'pod-whale-hunter': {
    'zh-TW': {
      name: '機構 13F 與高管獵手席位',
      style: '聰明錢複製 + 擁擠度反做',
      desc: '追蹤 SEC Form 4 高管增持信號並反向做空機構極度擁擠的一致性倉位。',
    },
    'zh-CN': {
      name: '机构 13F 与高管猎手席位',
      style: '聪明钱复制 + 拥挤度反做',
      desc: '追踪 SEC Form 4 高管增持信号并反向做空机构极度拥挤的一致性仓位。',
    },
    en: {
      name: 'Whale & Form-4 Hunter',
      style: '13F / Insider Clone + Fade',
      desc: 'Clones open-market executive conviction buys while fading overcrowded institutional longs.',
    },
  },
  'pod-macro-poly': {
    'zh-TW': {
      name: '全球宏觀與預測對沖席位',
      style: '跨市場非線性尾部保護',
      desc: '結合比特幣、24/7 黃金永續與 Polymarket 宏觀二元事件合約構建抗黑天鵝組合。',
    },
    'zh-CN': {
      name: '全球宏观与预测对冲席位',
      style: '跨市场非线性尾部保护',
      desc: '结合比特币、24/7 黄金永续与 Polymarket 宏观二元事件合约构建抗黑天鹅组合。',
    },
    en: {
      name: 'Macro & Polymarket Pod',
      style: 'Cross-Asset Tail Convexity',
      desc: 'Pairs BTC and 24/7 Gold Perps with live Polymarket binary macro tail protection.',
    },
  },
  'pod-cio-tailhedge': {
    'zh-TW': {
      name: '母基金全局風控對沖席位',
      style: '全局敞口平衡與內部撮合',
      desc: '實時監控全基金單一標的擁擠度，提供內部零滑點對手盤並自動掛載納指與黃金尾部保護。',
    },
    'zh-CN': {
      name: '母基金全局风控对冲席位',
      style: '全局敞口平衡与内部撮合',
      desc: '实时监控全基金单一标的拥挤度，提供内部零滑点对手盘并自动挂载纳指与黄金尾部保护。',
    },
    en: {
      name: 'CIO Tail-Risk Overlay',
      style: 'Master Beta & Internal Crossing',
      desc: 'Offsets single-name concentration across pods at 0.0 bps internal spread and shields master beta.',
    },
  },
  'pod-cio-manual': {
    'zh-TW': {
      name: '個人主理交易台 (你)',
      style: '自主多腿組合與跟單帳戶',
      desc: '你的專屬主理席位，右側下單卡、大鱷跟單與自組多腿訂單均在此席位執行。',
    },
    'zh-CN': {
      name: '个人主理交易台 (你)',
      style: '自主多腿组合与跟单账户',
      desc: '你的专属主理席位，右侧下单卡、大鳄跟单与自组多腿订单均在此席位执行。',
    },
    en: {
      name: 'Personal CIO Desk (You)',
      style: 'Sovereign Discretionary Account',
      desc: 'Your personal execution pod for Smart Hedge tickets, Rival playbooks, and custom Combos.',
    },
  },
}

const RIVAL_LOCALIZATION: Record<string, Record<Lang, { name: string; archetype: string; badge: string }>> = {
  'shadow-multistrat-13f': {
    'zh-TW': { name: '華爾街多策略 13F 基金', archetype: 'Millennium / Citadel 風格低波多空', badge: 'SEC 13F 持倉披露' },
    'zh-CN': { name: '华尔街多策略 13F 基金', archetype: 'Millennium / Citadel 风格低波多空', badge: 'SEC 13F 持仓披露' },
    en: { name: 'Wall St Multi-Strat 13F', archetype: 'Citadel / Millennium Style Dispersion', badge: 'SEC 13F-HR' },
  },
  'shadow-ai-macro': {
    'zh-TW': { name: 'AI 算力集中多頭巨鯨', archetype: 'Situational 風格重倉半導體與電力', badge: '13F 重倉算力帳本' },
    'zh-CN': { name: 'AI 算力集中多头巨鲸', archetype: 'Situational 风格重仓半导体与电力', badge: '13F 重仓算力账本' },
    en: { name: 'Situational AI Compute Whale', archetype: 'Concentrated AI Silicon & Power Long', badge: '13F AI Book' },
  },
  'shadow-csuite-insiders': {
    'zh-TW': { name: '矽谷高管 Form-4 內幕流', archetype: '剔除常規計畫後之高管真金買賣', badge: 'SEC Form 4 實時披露' },
    'zh-CN': { name: '硅谷高管 Form-4 内幕流', archetype: '剔除常规计划后之高管真金买卖', badge: 'SEC Form 4 实时披露' },
    en: { name: 'Silicon Valley Form-4 Insiders', archetype: 'Open-Market Executive Buy/Sell Flow', badge: 'SEC Form 4' },
  },
  'shadow-capitol-hill': {
    'zh-TW': { name: '美國國會議員持倉追蹤', archetype: '科技巨頭與國防 AI 披露籃子', badge: 'STOCK 法案交易披露' },
    'zh-CN': { name: '美国国会议员持仓追踪', archetype: '科技巨头与国防 AI 披露篮子', badge: 'STOCK 法案交易披露' },
    en: { name: 'Capitol Hill Disclosures', archetype: 'US Congressional Tech & Defense Basket', badge: 'STOCK Act PTR' },
  },
  'shadow-hlp-vault': {
    'zh-TW': { name: 'Hyperliquid HLP 做市金庫', archetype: '鏈上 24/7 自動做市與清算收益基準', badge: '鏈上實時金庫 API' },
    'zh-CN': { name: 'Hyperliquid HLP 做市金库', archetype: '链上 24/7 自动做市与清算收益基准', badge: '链上实时金库 API' },
    en: { name: 'Hyperliquid HLP Vault', archetype: 'On-Chain 24/7 Market-Making Benchmark', badge: 'Live Vault API' },
  },
  'shadow-global-macro': {
    'zh-TW': { name: '全球宏觀傳奇對沖基金', archetype: '黃金 + 比特幣 + AI 核心資產配置', badge: '13F 宏觀跨資產' },
    'zh-CN': { name: '全球宏观传奇对冲基金', archetype: '黄金 + 比特币 + AI 核心资产配置', badge: '13F 宏观跨资产' },
    en: { name: 'Duquesne / Tudor Global Macro', archetype: 'Hard-Asset Debasement + Secular AI', badge: '13F Macro Cross' },
  },
}

const MANDATE_LOCALIZATION: Record<string, Record<Lang, string>> = {
  all_weather_pod_shop: { 'zh-TW': '全天候均衡', 'zh-CN': '全天候均衡', en: 'All-Weather' },
  ls_equity_dispersion: { 'zh-TW': '多空選股剝離', 'zh-CN': '多空选股剥离', en: 'L/S Dispersion' },
  delta_neutral_carry: { 'zh-TW': '費率中性收租', 'zh-CN': '费率中性收租', en: 'Funding Carry' },
  macro_convex_tail: { 'zh-TW': '宏觀尾部對沖', 'zh-CN': '宏观尾部对冲', en: 'Macro Tail' },
}

export function localizePod(podId: string, fallbackName: string, fallbackStyle: string, fallbackDesc: string, lang: Lang) {
  const hit = POD_LOCALIZATION[podId]?.[lang]
  if (hit) return hit
  return { name: fallbackName, style: fallbackStyle, desc: fallbackDesc }
}

export function localizeRival(rivalId: string, fallbackName: string, fallbackArch: string, fallbackBadge: string, lang: Lang) {
  const hit = RIVAL_LOCALIZATION[rivalId]?.[lang]
  if (hit) return hit
  return { name: fallbackName, archetype: fallbackArch, badge: fallbackBadge }
}

export function localizeMandate(mandateId: string, fallbackName: string, lang: Lang): string {
  return MANDATE_LOCALIZATION[mandateId]?.[lang] || fallbackName
}

const PRESET_LOCALIZATION: Record<string, Record<Lang, { name: string; thesis: string }>> = {
  'pure-ai-silicon-alpha': {
    'zh-TW': {
      name: '純 AI 算力多空剝離 (零納指 Beta)',
      thesis: '做多前沿算力龍頭 (NVDA + PLTR)，同時做空傳統晶片與納指 100 永續剝離大盤系統性波動。',
    },
    'zh-CN': {
      name: '纯 AI 算力多空剥离 (零纳指 Beta)',
      thesis: '做多前沿算力龙头 (NVDA + PLTR)，同时做空传统芯片与纳指 100 永续剥离大盘系统性波动。',
    },
    en: {
      name: 'Pure AI Silicon Alpha (Zero Beta)',
      thesis: 'Isolate frontier AI compute & enterprise alpha while stripping out broad Nasdaq-100 and legacy x86 beta.',
    },
  },
  'hard-asset-monetary-spread': {
    'zh-TW': {
      name: '24/7 硬資產抗通膨價差 (BTC + 黃金)',
      thesis: '做多數位與實體硬通貨 (BTC + 黃金永續)，同時做空高 Beta 公鏈稀釋敞口 (ETH + SOL)。',
    },
    'zh-CN': {
      name: '24/7 硬资产抗通胀价差 (BTC + 黄金)',
      thesis: '做多数字与实体硬通货 (BTC + 黄金永续)，同时做空高 Beta 公链稀释敞口 (ETH + SOL)。',
    },
    en: {
      name: '24/7 Hard-Asset Monetary Spread',
      thesis: 'Long digital & physical stores of value (BTC + Gold Perp) funded by shorting high-beta L1 dilution.',
    },
  },
  'crypto-brokerage-tail-shield': {
    'zh-TW': {
      name: '加密券商進攻 + Polymarket 尾部護盾',
      thesis: '捕捉高彈性加密券商槓桿 (COIN + HOOD)，搭配 BTC 對沖與 Polymarket 二元黑天鵝保險。',
    },
    'zh-CN': {
      name: '加密券商进攻 + Polymarket 尾部护盾',
      thesis: '捕捉高弹性加密券商杠杆 (COIN + HOOD)，搭配 BTC 对冲与 Polymarket 二元黑天鹅保险。',
    },
    en: {
      name: 'Crypto Brokerage + Polymarket Shield',
      thesis: 'Capture high-beta crypto exchange leverage (COIN + HOOD) hedged with BTC & Polymarket tail protection.',
    },
  },
  'perp-funding-carry-neutral': {
    'zh-TW': {
      name: '24/7 市場中性資金費率收租籃子',
      thesis: '做多深度負費率永續合約、做空高正費率擁擠合約，零方向性收割每小時資金費率。',
    },
    'zh-CN': {
      name: '24/7 市场中性资金费率收租篮子',
      thesis: '做多深度负费率永续合约、做空高正费率拥挤合约，零方向性收割每小时资金费率。',
    },
    en: {
      name: '24/7 Perp Funding Carry Harvester',
      thesis: 'Market-neutral carry basket: long negative-funding perps against overcrowded positive-funding shorts.',
    },
  },
}

const STRESS_LOCALIZATION: Record<string, Record<Lang, string>> = {
  yen_carry_unwind: {
    'zh-TW': '日圓套息平倉與波動率閃崩 (2024.08 去槓桿)',
    'zh-CN': '日元套息平仓与波动率闪崩 (2024.08 去杠杆)',
    en: 'Yen Carry Unwind & VIX Spike (+65% VIX)',
  },
  ai_capex_derating: {
    'zh-TW': 'AI 資本開支週期殺估值 (−16% 算力半導體)',
    'zh-CN': 'AI 资本开支周期杀估值 (−16% 算力半导体)',
    en: 'Hyperscaler AI CapEx Digestion (−16% Semis)',
  },
  us10y_rate_shock: {
    'zh-TW': '美債 10Y 殖利率跳升 +60bps (估值緊縮)',
    'zh-CN': '美债 10Y 收益率跳升 +60bps (估值紧缩)',
    en: 'US 10Y Treasury Yield +60bps Rate Shock',
  },
  crypto_deleveraging: {
    'zh-TW': '週末加密高槓桿連環清算 (−22% Crypto)',
    'zh-CN': '周末加密高杠杆连环清算 (−22% Crypto)',
    en: 'Weekend Crypto Cascade (−22% BTC/Alts)',
  },
}

export function localizePreset(slug: string, fallbackName: string, fallbackThesis: string, lang: Lang) {
  return PRESET_LOCALIZATION[slug]?.[lang] || { name: fallbackName, thesis: fallbackThesis }
}

export function localizeStress(id: string, fallbackEn: string, fallbackZh: string, lang: Lang): string {
  return STRESS_LOCALIZATION[id]?.[lang] || (lang === 'en' ? fallbackEn : fallbackZh)
}

export function localizeIntentText(
  dossier: {
    inferred_intent: string
    vulnerability: string
    crowding_score: number
    llm_powered?: boolean
    metrics: { net_exposure_pct: number; net_beta: number; net_funding_annual_pct: number }
  },
  subjectName: string,
  lang: Lang
): { intent: string; vuln: string } {
  if (lang === 'en' || dossier.llm_powered) {
    return { intent: dossier.inferred_intent, vuln: dossier.vulnerability }
  }
  const exp = dossier.metrics.net_exposure_pct
  const beta = dossier.metrics.net_beta
  const carry = dossier.metrics.net_funding_annual_pct
  const crowd = dossier.crowding_score

  if (lang === 'zh-TW') {
    const intent =
      Math.abs(exp) <= 22
        ? `${subjectName} 目前採取高度市場中性的多空剝離架構（淨敞口 ${exp >= 0 ? '+' : ''}${exp.toFixed(1)}%，組合淨 Beta ${beta.toFixed(2)}x），專注捕捉個別龍頭相對強弱價差並免疫大盤指數波動。`
        : exp > 55
          ? `${subjectName} 呈現高集中度單邊多頭押注（淨多頭敞口 +${exp.toFixed(0)}%，組合 Beta ${beta.toFixed(2)}x），重倉順勢動能但缺乏大盤指數或宏觀黑天鵝保護。`
          : `${subjectName} 採取方向性偏多並搭配部分空頭對沖（淨敞口 ${exp >= 0 ? '+' : ''}${exp.toFixed(0)}%，淨 Beta ${beta.toFixed(2)}x，年化淨資金費率 ${carry >= 0 ? '+' : ''}${carry.toFixed(1)}%）。`
    const vuln =
      Math.abs(beta) > 0.45
        ? `未對沖的 ${beta.toFixed(2)}x 大盤 Beta 暴露於 VIX 恐慌跳升與美債殖利率衝擊；機構擁擠度達 ${crowd}/100，宏觀反轉時易觸發踩踏回撤。`
        : `整體方向性 Beta 極低（${beta.toFixed(2)}x），主要風險在於極端行情下多空腿相關性短暫失效或永續資金費率倒掛。`
    return { intent, vuln }
  }

  const intent =
    Math.abs(exp) <= 22
      ? `${subjectName} 当前采取高度市场中性的多空剥离架构（净敞口 ${exp >= 0 ? '+' : ''}${exp.toFixed(1)}%，组合净 Beta ${beta.toFixed(2)}x），专注捕捉个股相对强弱价差并免疫大盘指数波动。`
      : exp > 55
        ? `${subjectName} 呈现高集中度单边多头押注（净多头敞口 +${exp.toFixed(0)}%，组合 Beta ${beta.toFixed(2)}x），重仓顺势动能但缺乏大盘指数或宏观黑天鹅保护。`
        : `${subjectName} 采取方向性偏多并搭配部分空头对冲（净敞口 ${exp >= 0 ? '+' : ''}${exp.toFixed(0)}%，净 Beta ${beta.toFixed(2)}x，年化净资金费率 ${carry >= 0 ? '+' : ''}${carry.toFixed(1)}%）。`
  const vuln =
    Math.abs(beta) > 0.45
      ? `未对冲的 ${beta.toFixed(2)}x 大盘 Beta 暴露于 VIX 恐慌跳升与美债收益率冲击；机构拥挤度达 ${crowd}/100，宏观反转时易触发踩踏回撤。`
      : `整体方向性 Beta 极低（${beta.toFixed(2)}x），主要风险在于极端行情下多空腿相关性短暂失效或永续资金费率倒挂。`
  return { intent, vuln }
}
