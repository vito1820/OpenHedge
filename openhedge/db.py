"""Thread-safe SQLite WAL persistence layer for OpenHedge."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Dict, Generator, Optional

from openhedge.config import SETTINGS


def now_ms() -> int:
    return int(time.time() * 1000)


class Database:
    """Thread-safe SQLite WAL connection manager."""

    def __init__(self, db_path: Optional[str] = None) -> None:
        self.db_path = Path(db_path or SETTINGS.db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._local = threading.local()
        self._all_conns: list[sqlite3.Connection] = []
        self._conns_lock = threading.Lock()
        self._write_lock = threading.RLock()
        self._init_schema()

    def _get_conn(self) -> sqlite3.Connection:
        conn = getattr(self._local, "conn", None)
        if conn is None:
            conn = sqlite3.connect(str(self.db_path), timeout=30.0, check_same_thread=False)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA synchronous=NORMAL;")
            conn.execute("PRAGMA foreign_keys=ON;")
            self._local.conn = conn
            with self._conns_lock:
                self._all_conns.append(conn)
        return conn

    def close(self) -> None:
        with self._conns_lock:
            conns = list(self._all_conns)
            self._all_conns.clear()
        for c in conns:
            try:
                c.close()
            except Exception:
                pass
        self._local = threading.local()

    @contextmanager
    def read(self) -> Generator[sqlite3.Connection, None, None]:
        yield self._get_conn()

    @contextmanager
    def write(self) -> Generator[sqlite3.Connection, None, None]:
        with self._write_lock:
            conn = self._get_conn()
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise

    def _init_schema(self) -> None:
        with self.write() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS kv_cache (
                    cache_key TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    updated_ms INTEGER NOT NULL,
                    expires_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS fund_state (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    fund_name TEXT NOT NULL,
                    master_capital REAL NOT NULL,
                    unallocated_cash REAL NOT NULL,
                    epoch INTEGER NOT NULL DEFAULT 1,
                    total_internal_crossed_usd REAL NOT NULL DEFAULT 0.0,
                    total_saved_slippage_usd REAL NOT NULL DEFAULT 0.0,
                    total_saved_fees_usd REAL NOT NULL DEFAULT 0.0,
                    active_rival_id TEXT NOT NULL DEFAULT 'shadow-multistrat-13f',
                    execution_mode TEXT NOT NULL DEFAULT 'paper',
                    created_ms INTEGER NOT NULL,
                    updated_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS pods (
                    pod_id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    strategy_style TEXT NOT NULL,
                    source_kind TEXT NOT NULL DEFAULT 'builtin', -- builtin | external_agent | human_cio
                    api_token TEXT UNIQUE,
                    target_rival_id TEXT NOT NULL DEFAULT 'shadow-multistrat-13f',
                    status TEXT NOT NULL DEFAULT 'ACTIVE',       -- ACTIVE | THROTTLED | FROZEN
                    allocated_capital REAL NOT NULL,
                    cash_balance REAL NOT NULL,
                    realized_pnl REAL NOT NULL DEFAULT 0.0,
                    funding_pnl REAL NOT NULL DEFAULT 0.0,
                    fees_paid REAL NOT NULL DEFAULT 0.0,
                    internal_saved_usd REAL NOT NULL DEFAULT 0.0,
                    peak_equity REAL NOT NULL,
                    max_drawdown_pct REAL NOT NULL DEFAULT 0.0,
                    win_count INTEGER NOT NULL DEFAULT 0,
                    loss_count INTEGER NOT NULL DEFAULT 0,
                    trades_count INTEGER NOT NULL DEFAULT 0,
                    followers_count INTEGER NOT NULL DEFAULT 0,
                    description TEXT NOT NULL DEFAULT '',
                    created_ms INTEGER NOT NULL,
                    updated_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS positions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    pod_id TEXT NOT NULL,
                    symbol TEXT NOT NULL,
                    venue TEXT NOT NULL,            -- hl-perp | hl-xyz | us-equity | polymarket
                    side TEXT NOT NULL,             -- LONG | SHORT
                    quantity REAL NOT NULL,
                    entry_price REAL NOT NULL,
                    margin_used REAL NOT NULL,
                    leverage REAL NOT NULL DEFAULT 1.0,
                    combo_instance_id TEXT,
                    opened_ms INTEGER NOT NULL,
                    updated_ms INTEGER NOT NULL,
                    UNIQUE(pod_id, symbol, combo_instance_id),
                    FOREIGN KEY(pod_id) REFERENCES pods(pod_id)
                );

                CREATE TABLE IF NOT EXISTS combo_definitions (
                    combo_id TEXT PRIMARY KEY,
                    creator_pod_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    thesis TEXT NOT NULL,
                    category TEXT NOT NULL,
                    target_rival_id TEXT,
                    legs_json TEXT NOT NULL,
                    take_profit_pct REAL,
                    stop_loss_pct REAL,
                    trailing_stop_pct REAL,
                    copies_count INTEGER NOT NULL DEFAULT 0,
                    fades_count INTEGER NOT NULL DEFAULT 0,
                    created_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS combo_instances (
                    instance_id TEXT PRIMARY KEY,
                    combo_id TEXT NOT NULL,
                    pod_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    direction TEXT NOT NULL DEFAULT 'FOLLOW', -- FOLLOW | FADE
                    notional_usd REAL NOT NULL,
                    margin_allocated REAL NOT NULL,
                    entry_nav REAL NOT NULL DEFAULT 100.0,
                    peak_nav REAL NOT NULL DEFAULT 100.0,
                    current_nav REAL NOT NULL DEFAULT 100.0,
                    status TEXT NOT NULL DEFAULT 'OPEN',      -- OPEN | CLOSED_TP | CLOSED_SL | CLOSED_MANUAL | CLOSED_TRAIL | CLOSED_TIME
                    take_profit_pct REAL,
                    stop_loss_pct REAL,
                    trailing_stop_pct REAL,
                    max_hold_minutes INTEGER,
                    legs_snapshot_json TEXT NOT NULL,
                    thesis TEXT NOT NULL DEFAULT '',
                    opened_ms INTEGER NOT NULL,
                    closed_ms INTEGER,
                    realized_pnl REAL NOT NULL DEFAULT 0.0,
                    FOREIGN KEY(pod_id) REFERENCES pods(pod_id)
                );

                CREATE TABLE IF NOT EXISTS oms_triggers (
                    trigger_id TEXT PRIMARY KEY,
                    pod_id TEXT NOT NULL,
                    symbol TEXT,
                    combo_instance_id TEXT,
                    trigger_type TEXT NOT NULL,     -- LIMIT | TAKE_PROFIT | STOP_LOSS | TRAILING_STOP | TWAP_SLICE | TIME_STOP
                    side TEXT,
                    target_price REAL,
                    threshold_pct REAL,
                    notional_usd REAL,
                    slices_remaining INTEGER DEFAULT 1,
                    interval_sec INTEGER DEFAULT 60,
                    next_exec_ms INTEGER,
                    expires_ms INTEGER,
                    status TEXT NOT NULL DEFAULT 'ARMED', -- ARMED | TRIGGERED | CANCELLED
                    note TEXT DEFAULT '',
                    created_ms INTEGER NOT NULL,
                    triggered_ms INTEGER
                );

                CREATE TABLE IF NOT EXISTS fills (
                    fill_id TEXT PRIMARY KEY,
                    pod_id TEXT NOT NULL,
                    combo_instance_id TEXT,
                    symbol TEXT NOT NULL,
                    venue TEXT NOT NULL,
                    action TEXT NOT NULL,           -- OPEN_LONG | OPEN_SHORT | CLOSE_LONG | CLOSE_SHORT | REDUCE | FLIP
                    side TEXT NOT NULL,
                    quantity REAL NOT NULL,
                    notional_usd REAL NOT NULL,
                    mid_price REAL NOT NULL,
                    exec_price REAL NOT NULL,
                    slippage_bps REAL NOT NULL,
                    fee_usd REAL NOT NULL,
                    crossed_internally_usd REAL NOT NULL DEFAULT 0.0,
                    counterparty_pod_id TEXT,
                    realized_pnl REAL NOT NULL DEFAULT 0.0,
                    rationale TEXT NOT NULL DEFAULT '',
                    created_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS internal_crosses (
                    cross_id TEXT PRIMARY KEY,
                    symbol TEXT NOT NULL,
                    venue TEXT NOT NULL,
                    buyer_pod_id TEXT NOT NULL,
                    seller_pod_id TEXT NOT NULL,
                    crossed_usd REAL NOT NULL,
                    quantity REAL NOT NULL,
                    mid_price REAL NOT NULL,
                    saved_slippage_usd REAL NOT NULL,
                    saved_fees_usd REAL NOT NULL,
                    created_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS pod_follows (
                    follower_pod_id TEXT NOT NULL,
                    leader_pod_id TEXT NOT NULL,
                    scale_ratio REAL NOT NULL DEFAULT 0.25,
                    mode TEXT NOT NULL DEFAULT 'COPY', -- COPY | FADE
                    active INTEGER NOT NULL DEFAULT 1,
                    created_ms INTEGER NOT NULL,
                    PRIMARY KEY (follower_pod_id, leader_pod_id)
                );

                CREATE TABLE IF NOT EXISTS arena_events (
                    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    event_kind TEXT NOT NULL,       -- COMBO_OPEN | INTERNAL_CROSS | EPOCH_REALLOC | MARGIN_CUT | RIVAL_BEAT | OMS_TRIGGER | POD_JOIN
                    pod_id TEXT,
                    title TEXT NOT NULL,
                    detail TEXT NOT NULL,
                    payload_json TEXT NOT NULL DEFAULT '{}',
                    created_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS equity_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    entity_type TEXT NOT NULL,      -- FUND | POD | RIVAL
                    entity_id TEXT NOT NULL,
                    equity_usd REAL NOT NULL,
                    return_pct REAL NOT NULL,
                    recorded_ms INTEGER NOT NULL
                );
                """
            )

    def cache_get(self, key: str, allow_stale: bool = False) -> Optional[Any]:
        if not self.db_path.parent.exists():
            return None
        ts = now_ms()
        try:
            with self.read() as conn:
                row = conn.execute(
                    "SELECT payload_json, expires_ms FROM kv_cache WHERE cache_key = ?",
                    (key,),
                ).fetchone()
        except sqlite3.OperationalError:
            return None
        if not row:
            return None
        if not allow_stale and int(row["expires_ms"]) < ts:
            return None
        try:
            return json.loads(row["payload_json"])
        except Exception:
            return None

    def cache_set(self, key: str, payload: Any, ttl_sec: float) -> None:
        if not self.db_path.parent.exists():
            return
        ts = now_ms()
        exp = ts + int(ttl_sec * 1000)
        encoded = json.dumps(payload, ensure_ascii=False)
        try:
            with self.write() as conn:
                conn.execute(
                    """
                    INSERT INTO kv_cache (cache_key, payload_json, updated_ms, expires_ms)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT(cache_key) DO UPDATE SET
                        payload_json = excluded.payload_json,
                        updated_ms = excluded.updated_ms,
                        expires_ms = excluded.expires_ms
                    """,
                    (key, encoded, ts, exp),
                )
        except sqlite3.OperationalError:
            return

    def log_event(self, kind: str, title: str, detail: str, pod_id: Optional[str] = None, payload: Optional[Dict[str, Any]] = None) -> None:
        with self.write() as conn:
            conn.execute(
                """
                INSERT INTO arena_events (event_kind, pod_id, title, detail, payload_json, created_ms)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (kind, pod_id, title, detail, json.dumps(payload or {}, ensure_ascii=False), now_ms()),
            )
