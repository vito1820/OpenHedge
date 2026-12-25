"""Non-custodial Hyperliquid Agent Wallet bridge (Paper L2 Sim <-> Testnet <-> Mainnet)."""

from __future__ import annotations

from typing import Any, Dict

from openhedge.config import SETTINGS


class HyperliquidExecutionBridge:
    """Adapter for graduating winning OpenHedge Pods to Hyperliquid non-custodial Agent Wallets.

    Hyperliquid API/Agent Wallets are authorized sub-keys that can ONLY sign order placement
    and cancellation on Testnet or Mainnet and are barred at the L1 protocol level from withdrawals.
    """

    def __init__(self) -> None:
        self.mode = SETTINGS.execution_mode
        self.account_address = SETTINGS.hl_account_address
        self._sdk_available = False
        try:
            import eth_account  # noqa: F401
            self._sdk_available = True
        except ImportError:
            self._sdk_available = False

    def status(self) -> Dict[str, Any]:
        has_key = bool(self.account_address)
        return {
            "mode": self.mode,
            "venue_target": (
                "https://api.hyperliquid.xyz"
                if self.mode == "mainnet"
                else ("https://api.hyperliquid-testnet.xyz" if self.mode == "testnet" else "local-l2-livebook-sim")
            ),
            "agent_wallet_configured": has_key,
            "account_address": (self.account_address[:8] + "..." + self.account_address[-4:]) if len(self.account_address) > 14 else "",
            "signing_sdk_installed": self._sdk_available,
            "non_custodial_withdrawal_locked": True,
        }
