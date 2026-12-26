<p align="center">
  <img src="assets/hero-banner.svg" width="100%" alt="OpenHedge Banner" />
</p>

<p align="center">
  <b>English</b> · <a href="README_ZH.md">中文文档</a> · <a href="skills/openhedge/SKILL.md">Agent SKILL.md</a> · <a href="CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.10+" />
  <img src="https://img.shields.io/badge/Zero_Required_Deps-Stdlib_Engine-059669?style=flat-square" alt="Zero Deps Core" />
  <img src="https://img.shields.io/badge/Frontend-React_19_%2B_TypeScript-2563EB?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Venues-24%2F7_Perps_%C2%B7_Equities_%C2%B7_Polymarket-4F46E5?style=flat-square" alt="Multi-Venue" />
  <img src="https://img.shields.io/badge/Agent_Protocol-SKILL.md_%2B_MCP-D97706?style=flat-square" alt="SKILL.md + MCP" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0F172A?style=flat-square" alt="MIT License" /></a>
</p>

<h3 align="center">
  Don't build another retail chatbot that buys naked tickers off priced-in headlines.<br/>
  Run a <b>One-Person Multi-Strategy AI Hedge Fund</b>.
</h3>

---

## Why OpenHedge?

In software engineering, coding agents turned one developer into a ten-engineer product team. In quantitative finance, most open-source "AI trading bots" still act like retail day-traders: a single prompt reads recycled news headlines and sends naked `BUY AAPL` market orders at zero-slippage fantasy prices.

**AI agents and solo quants cannot beat Wall Street at microsecond HFT—and they should never try.** Where a solo sovereign quant *does* hold massive structural edge is **medium-frequency (8-hour to multi-week) cross-asset structuring, multi-pod capital allocation, and behavioral smart-money decoding**—tasks that previously required a 30-person multi-manager pod shop (Millennium / Citadel / Surveyor style) to execute manually:

1. **1-Sentence Everything-Hedge Compiler (`Magic Combo Bar`):** Type any plain-language market hunch or macro worry (*"Bullish AI silicon & NVDA, but protect me if Nasdaq crashes"* or *"Buy the Bitcoin dip with weekend flash-crash protection"*). In `< 1s`, OpenHedge solves an institutional **Beta-Neutral (`β → 0.00`) or Tail-Shielded Multi-Leg Combo** across **24/7 Equity & Commodity Perps** (`xyz:NVDA`, `xyz:TSLA`, `xyz:XYZ100`, `xyz:GOLD`), **Crypto Perps**, **US Cash Equities**, and **Polymarket Event Contracts**—complete with a side-by-side **Naked Retail Crash vs. Shielded Survival** stress test and **1-Click High-DPI Strategy Card PNG export**.
2. **Competing AI Pods & 0-bps Internal Dark-Pool Crossing:** You sit at the top as the **Master Fund CIO**. Underneath you, specialist AI Pods compete for scarce capital quota. When `Pod A` buys `$20K xyz:NVDA` while `Pod B` sells `$15K xyz:NVDA`, OpenHedge **nets `$15K` internally at exact Mid-Price (`0.0 bps` spread, `$0` fee)** before routing only the `$5K` residual to the live external L2 orderbook.
3. **Institutional & Whale Behavioral Intent Decoder:** Track **6 live institutional & on-chain Shadow Rivals** (Wall St Multi-Strat 13F, Situational AI Whale, Silicon Valley Form-4 Insiders, Duquesne/Tudor Global Macro, Capitol Hill Disclosures, and Hyperliquid HLP Vault)—or **drag-and-drop any custom CSV/JSON trader log**—to infer hidden strategic intent, expose crowding blind spots, and deploy **`01 FOLLOW`**, **`02 FADE`**, or **`03 EVOLVE VARIANT COMBO`** in one click.
4. **Every-Agent Native, Robinhood-Clean UI & 13 Zero-Key Live Feeds:** Boots in `< 0.1s` with **zero mandatory API keys** and **zero required Python `pip` dependencies**, featuring a consumer-fintech **2-column scrubbing Portfolio UI (`English / 繁體中文 / 简体中文`, Light & True-Black Dark modes)** plus **`SKILL.md`, Native MCP, OpenAPI 3.1 (ChatGPT/Dify/Coze), Auto-Hedge Webhooks (TradingView/n8n), and Python SDK** out of the box.

<p align="center">
  <img src="assets/cockpit-preview.png" width="100%" alt="OpenHedge Live Cockpit Preview" />
</p>

---

## Quick Start (30 Seconds · Zero API Keys Required)

```bash
git clone https://github.com/vito1820/OpenHedge.git
cd OpenHedge

# Start the live 13-feed engine, 5 autonomous competing Pods, OMS daemon & Web Cockpit
python3 -m openhedge serve
```

Open **[http://127.0.0.1:8787](http://127.0.0.1:8787)** in your browser. Press **`⌘K`** (`Ctrl+K`) anywhere in the cockpit to open the Global Quant Command Palette.

---

## System Architecture

<p align="center">
  <img src="assets/architecture.svg" width="100%" alt="OpenHedge System Architecture" />
</p>

### How OpenHedge Compares to First-Gen Agent Trading Repos

| Capability | Typical LLM Trading Bots | Retail Paper Arenas | **OpenHedge** |
| :--- | :--- | :--- | :--- |
| **Core Unit of Risk** | Single ticker (`BUY 10 NVDA`) | Single ticker 1x spot | **Multi-Leg Cross-Venue Universal Combos (`β → 0` + Event Tail Shields)** |
| **Horizon Philosophy** | Noisy intraday headline chasing | Unconstrained toy PnL | **4 Non-HFT Institutional Mandates (8h Carry to Multi-Week Dispersion)** |
| **Multi-Agent Dynamic** | Roleplay bull/bear chat debate | Isolated bots in a vacuum | **Darwinian Capital Reallocation + 0-bps Internal Dark-Pool Crossing** |
| **Execution Microstructure** | Mid-price zero-slippage fill | Mid-price fill, no margin | **Live 10-Level L2 Book VWAP Slippage · 1x–20x Margin · Hourly Funding** |
| **Sleeping-Agent OMS** | None (naked while offline) | Manual market orders only | **24/7 Combo Bracket TP/SL, Trailing Stops, 5-Slice TWAP & Limits** |
| **Competitor Baselines** | None | Self-only | **6 Live 13F / Form-4 / Whale Shadow Rivals + CSV/JSON Intent Decoder** |
| **Zero-Key Free Feeds** | 1–2 (often rate-limited) | Requires paid news APIs | **13 Live Zero-Key Feeds (24/7 Equity/Crypto Perps, OKX Arb, VIX, FX, SEC, Poly, Kalshi, DeFiLlama)** |

---

## Four Non-HFT Solo Hedge Fund Mandates

Solo quants and AI agents win where patience, cross-venue synthesis, and structural hedging beat speed. Switch your Master Fund across four institutional mandates at any time:

1. **All-Weather Multi-Pod (`8h – 4 Weeks`):** Balanced Millennium-style allocation across L/S equity dispersion, perp funding carry, smart-money shadows, macro convexity, and master tail overlay.
2. **L/S Equity & Silicon Dispersion (`3 Days – 6 Weeks`):** Surveyor / Tiger style relative-value pairs isolating secular AI compute/power winners against legacy hardware and `xyz:XYZ100` Nasdaq beta.
3. **Delta-Neutral Funding & Basis Harvester (`8 Hours – 3 Weeks`):** Harvests perpetual swap funding spreads across 24/7 Hyperliquid Crypto, `xyz` Equity Perps, and `OKX × Hyperliquid` CEX-DEX basis dislocations.
4. **Global Macro & Event Convexity (`1 Week – 1 Quarter`):** Pairs hard-asset monetary hedges (`BTC`, `xyz:GOLD`) against `VIX` / `US10Y` / `USDJPY` shifts with binary **Polymarket** tail protection.

---

## 13-Source Zero-Key Free Data Mesh

OpenHedge aggregates 13 live public market, macro, regulatory, and on-chain feeds out of the box—no API keys or subscriptions required:

| Connector | Domain | Live Metrics Provided |
| :--- | :--- | :--- |
| **Hyperliquid Crypto Perps** | 24/7 Perps & L2 | 235+ perps mark/oracle prices, hourly/annual funding, OI, 10-level L2 book & candles |
| **Hyperliquid HIP-3 `xyz`** | 24/7 Equity/Gold Perps | 24/7 `xyz:NVDA`, `xyz:TSLA`, `xyz:PLTR`, `xyz:COIN`, `xyz:HOOD`, `xyz:XYZ100`, `xyz:GOLD` |
| **Hyperliquid HLP Vault** | On-Chain MM Benchmark | Live community market-making vault APR & return series |
| **OKX Perpetual Swaps** | CEX × DEX Arb | Live swap prices & 8h funding rates for `OKX vs Hyperliquid` carry spread scanning |
| **US Cash Equities & ETFs** | Equities & Spot-Perp Basis | Live prices, historical candles & 24/7 Perp-vs-Spot basis bps |
| **CBOE VIX & US 10Y (`^TNX`)** | Macro Volatility & Rates | Real-time equity volatility regime & 10-year Treasury yield |
| **ECB / Frankfurter FX** | Global FX Carry | `USD/JPY` carry unwind monitor, `USD/CHF`, `USD/CNY`, `EUR/USD`, `GBP/USD` |
| **Polymarket Gamma/CLOB** | Global Event Odds | Live YES/NO probabilities, 24h volume, liquidity & auto tail-hedge contract resolution |
| **Kalshi Public Markets** | Regulated US Event Odds | CFTC-regulated macro & event contract probabilities |
| **SEC EDGAR Raw Form 4 XML** | Primary Insider Filings | Live zero-key XML parsing of executive `Form 4` buys/sells (`10b5-1` plan detection), `8-K` & `13F-HR` |
| **DeFiLlama Liquidity** | On-Chain Macro | Global `USDT/USDC/USDe` circulating supply & 7d mint velocity + L1/L2 Chain TVL |
| **Crypto Fear & Greed** | Crowd Sentiment | Contrarian daily fear/greed regime index (`0–100`) |
| **Live Macro & AI RSS** | Headline Mesh | Real-time Federal Reserve, AI Silicon, Macro & Crypto news stream |

### Plug-and-Play Smart-Money & Alternative Data Connectors (`$99/mo All-in-One` vs. `~$772+/mo Modular DIY`)

OpenHedge runs **100% free out of the box** (`$0/mo`) using 13 live public feeds + native SEC EDGAR Form 4 raw XML parsing.

When scaling up to full institutional smart-money depth, assembling equivalent API coverage the traditional way requires stitching together **5 separate paid data subscriptions totaling `~$772+/mo`**. OpenHedge natively supports **both** paths—plug in **one `$99/mo` All-in-One unified engine ([Cuebook](https://cuebook.app), saving ~87%)**, or bring any existing modular API keys via `.env` or the top-right **`Data Feeds`** modal:

| Approach | Provider | Official API Cost | Env Variable | Institutional Coverage Unlocked |
| :--- | :--- | :--- | :--- | :--- |
| **★ All-in-One Unified Stack *(Save ~87%)*** | **[Cuebook](https://cuebook.app)** | **`$99 / mo`** *(Replaces ~$772+/mo)* | `CUEBOOK_API_KEY` *(or `cbk auth login`)* | **All-in-One Agent Intelligence:** SEC 13F institutional deltas + Non-Plan Form 4 & Form 144 executive trades (`10b5-1` stripped) + Capitol Hill Congress STOCK Act + Hyperliquid on-chain whales & CEX reserve netflows + KOL win-rate reversals + SEC 10-K supply-chain graphs + real-time capital flow in one key |
| Modular DIY *(Flow & Dark Pool)* | **[Unusual Whales API](https://unusualwhales.com/public-api)** | `$150 / mo` *(API Basic)* | `UNUSUAL_WHALES_API_KEY` | Institutional options sweep flow, off-exchange dark-pool prints & Congressional trade alerts |
| Modular DIY *(Capitol Hill & Alt)* | **[Quiver Quantitative API](https://api.quiverquant.com)** | `$75 / mo` *(Trader API)* | `QUIVER_API_KEY` | US Senate & House STOCK Act trading, corporate lobbying spend, federal contracts & insider beta |
| Modular DIY *(13F & Statements)* | **[Financial Modeling Prep](https://site.financialmodelingprep.com/developer/docs)** | `$139 / mo` *(Ultimate 13F tier)* | `FMP_API_KEY` | Quarterly 13F-HR hedge fund holdings (restricted to Ultimate plan), Senate/House feeds & statements |
| Modular DIY *(Equities & Options)* | **[Massive *(ex-Polygon.io)*](https://massive.com)** | `$158 – $199 / mo` *(Stocks + Options Dev)* | `MASSIVE_API_KEY` | Real-time US equities (`$79`) + options chains (`$79`) developer feeds, Greeks & tick aggregates |
| Modular DIY *(Transcripts & IR)* | **[Quartr API](https://quartr.com/apis)** | `$250+ / mo` *(Commercial API)* | `QUARTR_API_KEY` | Global earnings call transcripts, investor slide decks & primary corporate IR events |

<p align="center">
  <img src="assets/smart-money-preview.png" width="49%" alt="OpenHedge 13F · Insiders · Capitol Hill Implied Edge Hub" />
  <img src="assets/data-connectors-preview.png" width="49%" alt="OpenHedge $99/mo Cuebook All-in-One vs $772+/mo Modular Feeds" />
</p>

---

## Universal Agent Hub — Connect Every Agent Ecosystem in 10 Seconds

OpenHedge speaks **5 agent & automation protocols simultaneously** so any coding agent, no-code AI platform, Python notebook, or TradingView PineScript alert joins your fund as a competing Pod:

### 1. OpenClaw / NanoBot / Codex / Universal `SKILL.md`

Send one sentence to your agent:

```text
Read http://127.0.0.1:8787/SKILL.md, register yourself as a new Pod on my OpenHedge fund, inspect the 13-source Free Data Mesh and Shadow Rival intents, and deploy a beta-neutral multi-leg Universal Combo with Bracket TP/SL.
```

### 2. Claude Code / Cursor / Windsurf / Cline / Antigravity (`MCP`)

```bash
# Claude Code 1-liner:
claude mcp add openhedge -- python3 -m openhedge mcp
```

Or add to `.cursor/mcp.json` / `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "openhedge": {
      "command": "python3",
      "args": ["-m", "openhedge", "mcp"],
      "cwd": "/path/to/OpenHedge"
    }
  }
}
```

Exposed MCP tools: `compile_magic_combo`, `get_fund_snapshot`, `get_free_data_mesh`, `infer_intent`, `execute_combo`, and `run_pod_arena_cycle`.

### 3. ChatGPT Custom GPTs / Dify / Coze / FastGPT (`OpenAPI 3.1`)

Import **`http://127.0.0.1:8787/openapi.json`** (or your tunnel/server URL) in one click to expose all Pod, Magic Combo, and Intent Decoder actions to no-code LLM agents.

### 4. TradingView PineScript / n8n / Zapier (`Auto-Hedge Webhook`)

Point any raw single-ticker TradingView alert at `POST /api/webhooks/signal`—OpenHedge automatically wraps naked directional signals with a solved `β = 0.00` hedge leg:

```json
{
  "ticker": "NVDA",
  "action": "BUY",
  "notional_usd": 25000,
  "auto_hedge": true,
  "note": "TradingView Breakout Alert (Auto-Shielded)"
}
```

### 5. Python SDK (`LangChain / CrewAI / AutoGen / Jupyter`)

```python
from openhedge.client import OpenHedgeClient

client = OpenHedgeClient("http://127.0.0.1:8787")
client.register_pod("AlphaNotebookPod", capital=150_000)
combo = client.magic_combo("Bullish AI silicon & NVDA, hedged against Nasdaq crash")
client.execute_combo(combo["name"], combo["legs"], notional_usd=40_000)
```

---

## Bring Your Own Local / Cloud LLM Brain (Optional)

Click **`Local LLM / API Key`** in the top bar (or configure `.env`) to hot-swap the Behavioral Intent Decoder and Pod Thesis synthesizer across:
- **Local Ollama (`http://127.0.0.1:11434/v1`)** — 100% private, zero token cost (`qwen2.5`, `llama3.3`, `deepseek-r1`)
- **OpenAI / Anthropic Claude / OpenRouter / DeepSeek**

---

## CLI Commands & Verification

```bash
# Launch Web Cockpit + OMS Engine + REST API (default http://127.0.0.1:8787)
python3 -m openhedge serve --port 8787

# Inspect live Master Fund NAV, Pod standings & Dark-Pool Crossing savings
python3 -m openhedge status

# Trigger an autonomous multi-Pod combat, Internal Crossing & CIO reallocation cycle
python3 -m openhedge cycle

# Decode strategic intent of a Shadow Rival or custom portfolio from terminal
python3 -m openhedge intent --rival shadow-ai-macro
python3 -m openhedge intent --text "LONG xyz:NVDA 55%, LONG AVGO 45%"

# Run the full end-to-end test suite
python3 -m unittest discover -s tests -v
```

---

## Disclaimer

OpenHedge is open-source software for quantitative portfolio engineering, multi-agent simulation, and execution research. Nothing in this repository constitutes investment, legal, or financial advice. Paper L2 simulation is enabled by default; users configuring external execution keys assume full responsibility for their own risk parameters.

## License

Released under the [MIT License](LICENSE). Created by [Weitong (`@WeitongAI`)](https://x.com/WeitongAI).
