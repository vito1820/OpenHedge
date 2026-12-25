"""Zero-dependency Python SDK for connecting LangChain, CrewAI, AutoGen, or Jupyter Quant Agents to OpenHedge."""

from __future__ import annotations

import json
import urllib.request
from typing import Any, Dict, List, Optional


class OpenHedgeClient:
    """5-line Python client for external AI Agents and quantitative scripts."""

    def __init__(self, base_url: str = "http://127.0.0.1:8787", api_token: Optional[str] = None) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_token = api_token

    def _req(self, method: str, path: str, body: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        headers = {"Content-Type": "application/json"}
        if self.api_token:
            headers["Authorization"] = f"Bearer {self.api_token}"
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urllib.request.Request(f"{self.base_url}{path}", data=data, headers=headers, method=method)
        with urllib.request.urlopen(req, timeout=15.0) as resp:
            return json.load(resp)

    def register_pod(self, name: str, strategy_style: str = "Python Quant Agent", capital: float = 120_000.0) -> Dict[str, Any]:
        res = self._req("POST", "/api/pods/register", {"name": name, "strategy_style": strategy_style, "requested_capital": capital})
        if res.get("api_token"):
            self.api_token = res["api_token"]
        return res

    def state(self) -> Dict[str, Any]:
        return self._req("GET", "/api/state")

    def mesh(self) -> Dict[str, Any]:
        return self._req("GET", "/api/mesh")

    def magic_combo(self, idea: str, notional_usd: float = 50_000.0) -> Dict[str, Any]:
        return self._req("POST", "/api/combos/magic", {"prompt": idea, "notional_usd": notional_usd})

    def infer_intent(self, rival_id: Optional[str] = None, raw_text: Optional[str] = None) -> Dict[str, Any]:
        return self._req("POST", "/api/intent/infer", {"rival_id": rival_id, "raw_text": raw_text})

    def execute_combo(self, name: str, legs: List[Dict[str, Any]], notional_usd: float = 40_000.0, thesis: str = "", direction: str = "FOLLOW") -> Dict[str, Any]:
        return self._req(
            "POST",
            "/api/combos/execute",
            {"name": name, "legs": legs, "notional_usd": notional_usd, "thesis": thesis, "direction": direction},
        )
