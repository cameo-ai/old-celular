"""Caché persistente en SQLite: guarda la última respuesta válida de cada colector.

Si una fuente externa falla (p. ej. Open-Meteo sin Internet), se sirve el último dato
conocido marcado como 'stale' en lugar de dejar la pantalla vacía.
"""
from __future__ import annotations

import json
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any


class Cache:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(str(path), check_same_thread=False)
        self._conn.execute(
            "CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, ts REAL NOT NULL, data TEXT NOT NULL)"
        )
        self._conn.commit()

    def get(self, key: str) -> tuple[float, Any] | None:
        with self._lock:
            row = self._conn.execute("SELECT ts, data FROM cache WHERE key = ?", (key,)).fetchone()
        if not row:
            return None
        return row[0], json.loads(row[1])

    def set(self, key: str, data: Any) -> float:
        ts = time.time()
        with self._lock:
            self._conn.execute(
                "INSERT INTO cache (key, ts, data) VALUES (?, ?, ?) "
                "ON CONFLICT(key) DO UPDATE SET ts = excluded.ts, data = excluded.data",
                (key, ts, json.dumps(data, ensure_ascii=False)),
            )
            self._conn.commit()
        return ts
