"""Configuration, curated cross-market universes, and Combo templates for OpenHedge."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List


def _load_dotenv_file() -> None:
    env_path = Path.cwd() / ".env"
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


_load_dotenv_file()


@dataclass(frozen=True)
class Settings:
    host: str = os.environ.get("OPENHEDGE_HOST", "127.0.0.1")
    port: int = int(os.environ.get("OPENHEDGE_PORT", "8787"))
    db_path: str = os.environ.get("OPENHEDGE_DB_PATH", "./data/openhedge.db")
    master_capital: float = float(os.environ.get("OPENHEDGE_MASTER_CAPITAL", "1000000"))
    execution_mode: str = os.environ.get("OPENHEDGE_EXECUTION_MODE", "paper").lower()
    taker_fee_bps: float = float(os.environ.get("OPENHEDGE_TAKER_FEE_BPS", "3.5"))
    maker_fee_bps: float = float(os.environ.get("OPENHEDGE_MAKER_FEE_BPS", "1.0"))
    pod_drawdown_cut_pct: float = float(os.environ.get("OPENHEDGE_POD_DD_CUT_PCT", "5.0"))
    pod_drawdown_freeze_pct: float = float(os.environ.get("OPENHEDGE_POD_DD_FREEZE_PCT", "9.0"))
    openai_api_key: str = os.environ.get("OPENAI_API_KEY", "")
    openai_base_url: str = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    llm_model: str = os.environ.get("OPENHEDGE_LLM_MODEL", "gpt-4.1-mini")
    hl_account_address: str = os.environ.get("HYPERLIQUID_ACCOUNT_ADDRESS", "")


SETTINGS = Settings()

# Featured 24/7 Hyperliquid Crypto Perps
CRYPTO_PERP_UNIVERSE: List[str] = [
    "BTC", "ETH", "SOL", "HYPE", "XRP", "DOGE", "SUI", "AVAX", "LINK", "AAVE", "NEAR", "ARB"
]

# Featured 24/7 Hyperliquid HIP-3 Equity, Index & Commodity Perps (dex="xyz")
XYZ_PERP_UNIVERSE: List[str] = [
    "xyz:NVDA", "xyz:TSLA", "xyz:XYZ100", "xyz:GOLD", "xyz:PLTR",
    "xyz:COIN", "xyz:HOOD", "xyz:INTC", "xyz:AAPL", "xyz:MSFT",
    "xyz:GOOGL", "xyz:AMZN", "xyz:META"
]

# Featured US Cash Equities & Macro ETFs
US_EQUITY_UNIVERSE: List[str] = [
    "NVDA", "TSLA", "AAPL", "MSFT", "GOOGL", "AMZN", "META",
    "AVGO", "MU", "TSM", "VRT", "ANET", "AMD", "INTC",
    "PLTR", "COIN", "HOOD", "QQQ", "SPY", "IBIT", "GLD"
]

# SEC CIK directory for primary 13F / Form 4 / 8-K tracking
SEC_TICKER_CIKS: Dict[str, str] = {
    "NVDA": "0001045810",
    "TSLA": "0001318605",
    "AAPL": "0000320193",
    "MSFT": "0000789019",
    "GOOGL": "0001652044",
    "AMZN": "0001018724",
    "META": "0001326801",
    "AVGO": "0001730168",
    "AMD": "0000002488",
    "INTC": "0000050863",
    "PLTR": "0001321655",
    "COIN": "0001679788",
    "HOOD": "0001783879",
    "MU": "0000723125",
}

# Approximate Nasdaq-100 / Market Beta coefficients for Combo Net-Beta calculation
ASSET_BETA_MAP: Dict[str, float] = {
    "xyz:XYZ100": 1.00,
    "QQQ": 1.00,
    "SPY": 0.85,
    "xyz:NVDA": 1.65,
    "NVDA": 1.65,
    "xyz:TSLA": 1.80,
    "TSLA": 1.80,
    "xyz:PLTR": 1.75,
    "PLTR": 1.75,
    "xyz:COIN": 2.10,
    "COIN": 2.10,
    "xyz:HOOD": 1.70,
    "HOOD": 1.70,
    "xyz:INTC": 1.15,
    "INTC": 1.15,
    "xyz:AAPL": 1.05,
    "AAPL": 1.05,
    "xyz:MSFT": 1.05,
    "MSFT": 1.05,
    "xyz:GOOGL": 1.10,
    "GOOGL": 1.10,
    "xyz:AMZN": 1.15,
    "AMZN": 1.15,
    "xyz:META": 1.25,
    "META": 1.25,
    "AVGO": 1.45,
    "MU": 1.55,
    "TSM": 1.35,
    "VRT": 1.60,
    "AMD": 1.60,
    "xyz:GOLD": 0.08,
    "GLD": 0.08,
    "BTC": 1.35,
    "IBIT": 1.35,
    "ETH": 1.55,
    "SOL": 1.85,
    "HYPE": 1.95,
}

# Pre-built signature "Everything-Combo" templates for instant 1-click deployment
PRESET_COMBOS: List[Dict[str, Any]] = [
    {
        "slug": "pure-ai-silicon-alpha",
        "name": "Pure AI Silicon Alpha (Zero Nasdaq Beta)",
        "thesis": "Isolate frontier AI compute & enterprise orchestration alpha while stripping out broad Nasdaq-100 and legacy x86 beta.",
        "category": "Equity Perp Dispersion",
        "target_rival": "shadow-ai-macro",
        "take_profit_pct": 12.0,
        "stop_loss_pct": 4.5,
        "legs": [
            {"symbol": "xyz:NVDA", "side": "LONG", "weight": 0.38, "leverage": 2.0},
            {"symbol": "xyz:PLTR", "side": "LONG", "weight": 0.17, "leverage": 2.0},
            {"symbol": "xyz:INTC", "side": "SHORT", "weight": 0.20, "leverage": 2.0},
            {"symbol": "xyz:XYZ100", "side": "SHORT", "weight": 0.25, "leverage": 2.0},
        ],
    },
    {
        "slug": "hard-asset-monetary-spread",
        "name": "24/7 Hard-Asset Monetary Debasement Spread",
        "thesis": "Long digital & physical monetary stores of value (BTC + 24/7 Gold Perp) funded by shorting high-beta L1 execution dilution (ETH + ARB).",
        "category": "Cross-Asset Macro",
        "target_rival": "shadow-multistrat-13f",
        "take_profit_pct": 15.0,
        "stop_loss_pct": 5.0,
        "legs": [
            {"symbol": "BTC", "side": "LONG", "weight": 0.35, "leverage": 2.0},
            {"symbol": "xyz:GOLD", "side": "LONG", "weight": 0.30, "leverage": 2.0},
            {"symbol": "ETH", "side": "SHORT", "weight": 0.25, "leverage": 2.0},
            {"symbol": "SOL", "side": "SHORT", "weight": 0.10, "leverage": 2.0},
        ],
    },
    {
        "slug": "crypto-brokerage-tail-shield",
        "name": "Crypto Exchange Upside + Polymarket Tail Shield",
        "thesis": "Capture high-beta crypto exchange operating leverage (COIN + HOOD perps) hedged with BTCperp basis & live Polymarket downside event protection.",
        "category": "Everything-Hedge",
        "target_rival": "shadow-capitol-hill",
        "take_profit_pct": 14.0,
        "stop_loss_pct": 4.5,
        "legs": [
            {"symbol": "xyz:COIN", "side": "LONG", "weight": 0.35, "leverage": 2.0},
            {"symbol": "xyz:HOOD", "side": "LONG", "weight": 0.30, "leverage": 2.0},
            {"symbol": "BTC", "side": "SHORT", "weight": 0.25, "leverage": 1.5},
            {"symbol": "POLY:AUTO_TAIL", "side": "LONG", "weight": 0.10, "leverage": 1.0},
        ],
    },
    {
        "slug": "perp-funding-carry-neutral",
        "name": "24/7 Perp Funding Carry Harvester",
        "thesis": "Market-neutral carry basket: long deeply negative-funding perps (where shorts pay longs) against overcrowded positive-funding perps.",
        "category": "Delta-Neutral Carry",
        "target_rival": "shadow-hlp-vault",
        "take_profit_pct": 8.0,
        "stop_loss_pct": 3.0,
        "legs": [
            {"symbol": "xyz:COIN", "side": "LONG", "weight": 0.28, "leverage": 2.0},
            {"symbol": "xyz:HOOD", "side": "LONG", "weight": 0.22, "leverage": 2.0},
            {"symbol": "BTC", "side": "SHORT", "weight": 0.30, "leverage": 2.0},
            {"symbol": "xyz:GOLD", "side": "SHORT", "weight": 0.20, "leverage": 2.0},
        ],
    },
]
