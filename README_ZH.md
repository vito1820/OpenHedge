<p align="center">
  <img src="assets/hero-banner.svg" width="100%" alt="OpenHedge Banner" />
</p>

<p align="center">
  <a href="README.md">English</a> · <b>中文文档</b> · <a href="skills/openhedge/SKILL.md">Agent SKILL.md</a> · <a href="CONTRIBUTING.md">参与贡献</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.10+" />
  <img src="https://img.shields.io/badge/零必装依赖-纯标准库核心引擎-059669?style=flat-square" alt="Zero Deps Core" />
  <img src="https://img.shields.io/badge/前端驾驶舱-React_19_%2B_TypeScript-2563EB?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/全天候跨市场-24%2F7_美股永续_%C2%B7_加密_%C2%B7_预测市场-4F46E5?style=flat-square" alt="Multi-Venue" />
  <img src="https://img.shields.io/badge/Agent_原生协议-SKILL.md_%2B_MCP-D97706?style=flat-square" alt="SKILL.md + MCP" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0F172A?style=flat-square" alt="MIT License" /></a>
</p>

<h3 align="center">
  告别看二道新闻裸买单只标的的玩具交易机器人。<br/>
  用 <b>OpenHedge</b> 搭建属于你自己的<b>「一人多策略 AI 对冲基金（One-Person Pod Shop）」</b>。
</h3>

---

## 为什么做 OpenHedge？

在软件工程领域，Coding Agent 已经让一名工程师拥有了十人研发团队的战斗力；但在量化与金融交易领域，绝大多数开源“AI 炒股项目”依然停留在散户玩具阶段——让单个 Prompt 读几条已被市场充分定价的滞后新闻，然后在零滑点假想盘里裸买单只股票（`BUY 10 AAPL`）。

**AI Agent 与个人量化绝对不应该去碰拼机房微秒延迟的高频交易（HFT）。**「一人对冲基金（Solo Quant）」真正具备降维优势的战场，是过去需要 Citadel、Millennium 等多策略平台几十人团队才能协同完成的**中低频（8 小时资金费率周期～数周维度）跨市场合成对冲、多 Pod 达尔文分仓博弈与对手盘行为意图解码**：

1. **万物皆可合成对冲（Universal Combos，拒绝裸奔单标的）**：将 **7×24 美股/黄金/纳指永续**（Hyperliquid HIP-3 `xyz:NVDA`、`xyz:TSLA`、`xyz:XYZ100`、`xyz:GOLD`）、**加密永续**（`BTC/ETH/SOL/HYPE`）、**美股现货** 与 **Polymarket 预测市场合约** 一键合成为独立的合成资产，支持**一键求解零大盘 Beta（`Solve β = 0`）**、**历史波动率反比风险平价（Risk Parity）** 与 **4 大极端宏观危机压力测试**。
2. **多 Pod 夺资博弈 & 母基金内部暗池零滑点撮合（Internal Dark-Pool Crossing）**：你作为母基金 **CIO（首席投资官）** 统管总资金池，麾下多个策略迥异的 AI Pod 同台拼抢购买力配额。当 `Pod A` 想买入 `$20,000 xyz:NVDA` 而 `Pod B` 想卖出 `$15,000 xyz:NVDA` 时，系统优先在**母基金内部按盘口中间价 `0.0 bps` 零滑点、`$0` 零手续费交叉对冲净额**，仅将净敞口 `$5,000` 打向外部实时 L2 订单簿。
3. **6 大华尔街/链上假想敌追踪 & 行为意图推断实验室（跟 / 反 / 出新 Combo）**：实时追踪华尔街多策略 13F、AI 算力巨鲸、硅谷高管 Form-4 内幕流、全球宏观基金、国会披露及 Hyperliquid HLP 做市金库——也支持**直接拖入任意外部交易员的 CSV / JSON 持仓文件 + 接入本地 Ollama 或云端 API Key**，自动推断其战略意图与拥挤度软肋，一键生成 **`01 跟单复制`、`02 反向狙击`、`03 剥离盲区演化新对冲 Combo`**。
4. **13 路免 Key 实时全球数据矩阵 + 现代交易终端体验（繁體 / 简体 / EN 三语独立切换）**：纯 Python 标准库后端 + 预编译 React 19 双栏交互式净值曲线与右侧悬浮下单卡（支持日间纯白与 `#000000` 纯黑夜间模式，繁中/简中/英文完全隔离零混排），**无需配置任何付费 API Key、无需额外安装第三方依赖**，极速启动。

<p align="center">
  <img src="assets/cockpit-preview.png" width="100%" alt="OpenHedge 驾驶舱实拍预览" />
</p>

---

## 30 秒极速启动（零 API Key 门槛）

```bash
git clone https://github.com/vito1820/OpenHedge.git
cd OpenHedge

# 一键拉起 13 路实时数据底座、5 大自动博弈 Pods、离线 OMS 盯盘引擎与中英双语 Web 驾驶舱
python3 -m openhedge serve
```

浏览器打开 **[http://127.0.0.1:8787](http://127.0.0.1:8787)** 即可进入驾驶舱。在任意界面按 **`⌘K`**（Windows/Linux 按 `Ctrl+K`）呼出全局量化指令面板。

---

## 系统架构与「一人基金」四大非高频流派

<p align="center">
  <img src="assets/architecture.svg" width="100%" alt="OpenHedge 系统架构图" />
</p>

你可以在驾驶舱顶部随时切换母基金的 **4 大非高频专业流派（Mandate Modes）**，系统会自动重配各策略 Pod 的资金额度：

- **全天候多策略均衡母基金（All-Weather Multi-Pod，`8小时 – 4周`）**：均衡分配多空剥离、永续资金费率套利、机构/高管影子猎手、宏观非线性对冲与 CIO 全局尾部保护。
- **产业链多空剥离主导（L/S Silicon Dispersion，`3天 – 6周`）**：重仓剥离了纳指 Beta（`xyz:XYZ100`）与老旧硬件（`xyz:INTC`）的纯 AI 算力/电力相对强弱配对。
- **市场中性资金费率与跨所套利（Delta-Neutral Carry，`8小时 – 3周`）**：扫描 Hyperliquid 全场永续与 `OKX × Hyperliquid` 跨所费率差，做多深度负费率合约、做空拥挤高正费率合约收割时间价值。
- **全球宏观与预测市场尾部对冲（Macro & Event Convexity，`1周 – 1季度`）**：围绕 `VIX`、美债 `10Y` 收益率、`USD/JPY` 套息汇率与硬通货（`BTC` + `xyz:GOLD`）布局，并自动挂载 **Polymarket** 二元事件黑天鹅保护垫。

---

## 聪明钱与另类数据源插拔矩阵（`$99/月 All-in-One` vs `~$772+/月 单维度自拼装`）

OpenHedge 开箱即内置 **13 路免 Key 实时全球数据底座 + SEC EDGAR Form 4 原生 XML 高管交易解析（`$0 / 月` 免费运行）**。

如果你希望解锁全量机构级聪明钱深度，传统方案需要分别购买拼装 **5 套海外商业数据 API，每月合计高达 `~$772+ / 月`**。OpenHedge 在 `.env` 与右上角 **`数据源 Key`** 面板中同时支持两种接入路径——**一把 Key 全能打通（[Cuebook](https://cuebook.app) `$99 / 月` All-in-One，立省 ~87%）**，或复用你手头已有的任意单维度 API：

| 接入范式 | 数据源名称 | 官方 API 月费参考 | 环境变量 | 覆盖能力（13F · 高管内幕 · 国会山 · 巨鲸暗池 · 产业链） |
| :--- | :--- | :--- | :--- | :--- |
| **★ All-in-One 全能底座 *(立省 ~87%)*** | **[Cuebook](https://cuebook.app)** | **`$99 / 月`** *(1 Key 顶替 ~$772+/月)* | `CUEBOOK_API_KEY` *(或 `cbk auth login`)* | **一站式 Agent 投研与聪明钱引擎**：单 Key 同时打通 SEC 13F 机构季度调仓、剔除 10b5-1 噪音的 Non-Plan Form 4 & Form 144 高管真金买卖、美国国会山议员披露、Hyperliquid 链上巨鲸与 CEX 净流向、KOL 历史胜率与多空反转、10-K 供应链图谱及实时资金流 |
| 单维度拼装 *(期权与暗池)* | **[Unusual Whales API](https://unusualwhales.com/public-api)** | `$150 / 月` *(API Basic 档)* | `UNUSUAL_WHALES_API_KEY` | 美股大单期权异动（Options Flow）、场外暗池成交打印（Dark Pool Prints）与国会山 API |
| 单维度拼装 *(国会与游说)* | **[Quiver Quantitative API](https://api.quiverquant.com)** | `$75 / 月` *(Trader API 档)* | `QUIVER_API_KEY` | 美国参众两院 STOCK 法案交易、企业国会游说支出、国防政府订单与内部人指标 |
| 单维度拼装 *(13F 与财报三表)* | **[Financial Modeling Prep](https://site.financialmodelingprep.com/developer/docs)** | `$139 / 月` *(Ultimate 13F 档)* | `FMP_API_KEY` | 季度 13F-HR 对冲基金持仓明细（仅 Ultimate 档开放 13F API）、参众两院披露与财务三表 |
| 单维度拼装 *(美股期权行情)* | **[Massive *(原 Polygon.io)*](https://massive.com)** | `$158 – $199 / 月` *(Stocks+Options Dev)* | `MASSIVE_API_KEY` | 美股现货（`$79`）+ 期权链（`$79`）开发者实时行情、希腊字母与聚合 K 线 |
| 单维度拼装 *(电话会与投关)* | **[Quartr API](https://quartr.com/apis)** | `$250+ / 月` *(商业机构 API)* | `QUARTR_API_KEY` | 全球上市公司财报电话会议逐字稿、投资者路演 PPT 与一手投关披露 |

<p align="center">
  <img src="assets/smart-money-preview.png" width="49%" alt="OpenHedge 机构 13F · 高管内幕 · 国会山隐含价值情报中心" />
  <img src="assets/data-connectors-preview.png" width="49%" alt="OpenHedge $99/月 Cuebook All-in-One vs $772+/月 独立数据源对比" />
</p>

---

## 全生态 Agent 10 秒无缝接入（支持所有主流 Agent 与自动化平台）

OpenHedge 同时内置 **5 套标准接入协议**，无论你用哪款 Coding Agent、低代码平台还是看盘软件告警，都能直接化身为母基金旗下的新 Pod：

1. **OpenClaw / NanoBot / Codex / 通用 `SKILL.md` 一句话接入**：
   ```text
   Read http://127.0.0.1:8787/SKILL.md, register yourself as a new Pod on my OpenHedge fund, inspect the 13-source Free Data Mesh and Shadow Rival intents, and deploy a beta-neutral multi-leg Universal Combo with Bracket TP/SL.
   ```
2. **Claude Code / Cursor / Windsurf / Cline / Antigravity 原生 `MCP` 接入**：
   ```bash
   claude mcp add openhedge -- python3 -m openhedge mcp
   ```
3. **ChatGPT Custom GPTs / Dify / Coze（扣子）/ FastGPT 一键导入 `OpenAPI 3.1`**：
   直接填入 Schema 地址：`http://127.0.0.1:8787/openapi.json`
4. **TradingView 告警 / n8n / Zapier 自动加对冲护甲 Webhook（`POST /api/webhooks/signal`）**：
   把普通单标的买入信号发给 OpenHedge，当 `"auto_hedge": true` 时自动为你求解并挂载零 Beta 纳指对冲腿！
5. **零依赖 Python SDK（`LangChain / CrewAI / AutoGen / Jupyter`）**：
   ```python
   from openhedge.client import OpenHedgeClient

   client = OpenHedgeClient("http://127.0.0.1:8787")
   client.register_pod("QuantNotebookPod", capital=150_000)
   combo = client.magic_combo("看好 AI 算力和英伟达，但怕美股崩盘")
   client.execute_combo(combo["name"], combo["legs"], notional_usd=40_000)
   ```

---

## 免责声明与开源协议

OpenHedge 仅用于量化组合工程、多智能体博弈仿真与交易执行机制研究，不构成任何投资建议。系统默认运行在基于实时 L2 盘口深度的本地仿真模式；用户如自行配置外部实盘签名密钥，需自行承担全部市场与交易风险。

本项目采用 [MIT License](LICENSE) 开源 · 作者：[Weitong (`@WeitongAI`)](https://x.com/WeitongAI)。
