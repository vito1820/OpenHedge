"""Multi-provider LLM runtime client (OpenAI, Anthropic Claude, OpenRouter, DeepSeek, Local Ollama)."""

from __future__ import annotations

import json
import threading
import urllib.request
from typing import Any, Dict, Optional

from openhedge.config import SETTINGS


class LLMRuntimeConfig:
    """Thread-safe runtime LLM configuration (editable live from Web UI Settings or .env)."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.provider: str = "ollama" if "11434" in SETTINGS.openai_base_url else "openai_compat"
        self.api_key: str = SETTINGS.openai_api_key
        self.base_url: str = SETTINGS.openai_base_url
        self.model: str = SETTINGS.llm_model

    def update(
        self,
        *,
        provider: Optional[str] = None,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
    ) -> Dict[str, Any]:
        with self._lock:
            if provider is not None:
                self.provider = provider.strip().lower()
            if api_key is not None:
                self.api_key = api_key.strip()
            if base_url is not None and base_url.strip():
                self.base_url = base_url.strip().rstrip("/")
            if model is not None and model.strip():
                self.model = model.strip()
            return self.public_status()

    def public_status(self) -> Dict[str, Any]:
        with self._lock:
            is_ollama = self.provider == "ollama" or "11434" in self.base_url
            configured = bool(self.api_key) or is_ollama
            masked = (self.api_key[:6] + "..." + self.api_key[-4:]) if len(self.api_key) > 12 else ("***" if self.api_key else "")
            return {
                "provider": self.provider,
                "base_url": self.base_url,
                "model": self.model,
                "configured": configured,
                "masked_key": masked,
            }

    def chat_completion(self, system_prompt: str, user_prompt: str, max_tokens: int = 550, temperature: float = 0.25) -> Optional[str]:
        with self._lock:
            provider = self.provider
            api_key = self.api_key
            base_url = self.base_url
            model = self.model

        is_ollama = provider == "ollama" or "11434" in base_url
        if not api_key and not is_ollama:
            return None

        try:
            if provider == "anthropic" or "anthropic.com" in base_url:
                url = "https://api.anthropic.com/v1/messages" if "anthropic.com" not in base_url else f"{base_url}/messages"
                body = {
                    "model": model or "claude-sonnet-4-20250514",
                    "max_tokens": max_tokens,
                    "temperature": temperature,
                    "system": system_prompt,
                    "messages": [{"role": "user", "content": user_prompt}],
                }
                req = urllib.request.Request(
                    url,
                    data=json.dumps(body).encode("utf-8"),
                    headers={
                        "Content-Type": "application/json",
                        "x-api-key": api_key,
                        "anthropic-version": "2023-06-01",
                    },
                )
                with urllib.request.urlopen(req, timeout=15.0) as resp:
                    data = json.load(resp)
                blocks = data.get("content") or []
                return (blocks[0].get("text") or "").strip() if blocks else None

            # OpenAI-compatible (OpenAI, OpenRouter, DeepSeek, Local Ollama /v1/chat/completions)
            url = f"{base_url}/chat/completions"
            headers = {"Content-Type": "application/json"}
            if api_key:
                headers["Authorization"] = f"Bearer {api_key}"
            body = {
                "model": model,
                "temperature": temperature,
                "max_tokens": max_tokens,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            }
            req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers=headers)
            with urllib.request.urlopen(req, timeout=15.0) as resp:
                data = json.load(resp)
            txt = (((data.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
            return txt or None
        except Exception:
            return None


LLM_RUNTIME = LLMRuntimeConfig()


def generate_pod_thesis_if_configured(pod_name: str, context_summary: str, fallback_thesis: str) -> str:
    txt = LLM_RUNTIME.chat_completion(
        system_prompt=(
            "You are a terse, clinical multi-strategy hedge fund Pod PM at OpenHedge. "
            "Write a 1-2 sentence institutional execution rationale citing exact numbers and legs. No hype."
        ),
        user_prompt=f"Pod: {pod_name}\nLive Market Context: {context_summary}\nProposed Combo: {fallback_thesis}",
        max_tokens=140,
        temperature=0.25,
    )
    return txt if txt else fallback_thesis
