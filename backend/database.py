"""
Supabase client via direct REST API calls (httpx).
Avoids the supabase-py SDK which has build issues on Python 3.14.
"""

import os
from functools import lru_cache
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")


class SupabaseClient:
    """Minimal Supabase REST client using httpx."""

    def __init__(self, url: str, key: str):
        self.url = url.rstrip("/")
        self.headers = {
            "apikey":        key,
            "Authorization": f"Bearer {key}",
            "Content-Type":  "application/json",
            "Prefer":        "return=minimal",
        }

    def _rest(self, table: str) -> str:
        return f"{self.url}/rest/v1/{table}"

    # ------------------------------------------------------------------
    # SELECT
    # ------------------------------------------------------------------
    def select(self, table: str, columns: str = "*", filters: dict | None = None,
               order: str | None = None, limit: int | None = None) -> list[dict]:
        params: dict = {"select": columns}
        if filters:
            params.update(filters)
        if order:
            params["order"] = order
        if limit:
            params["limit"] = str(limit)
        r = httpx.get(
            self._rest(table), headers=self.headers, params=params, timeout=30
        )
        r.raise_for_status()
        return r.json()

    # ------------------------------------------------------------------
    # UPSERT
    # ------------------------------------------------------------------
    def upsert(self, table: str, rows: list[dict], on_conflict: str) -> None:
        if not rows:
            return
        headers = {
            **self.headers,
            "Prefer": f"resolution=merge-duplicates,return=minimal",
        }
        r = httpx.post(
            self._rest(table),
            headers=headers,
            json=rows,
            params={"on_conflict": on_conflict},
            timeout=60,
        )
        r.raise_for_status()

    # ------------------------------------------------------------------
    # Convenience wrappers that mimic supabase-py call style
    # ------------------------------------------------------------------
    def table(self, name: str) -> "_TableQuery":
        return _TableQuery(self, name)


class _TableQuery:
    """Chainable query builder (minimal subset needed by this app)."""

    def __init__(self, client: SupabaseClient, table: str):
        self._client = client
        self._table  = table
        self._select = "*"
        self._filters: dict = {}
        self._order: list[str] = []
        self._limit: int | None = None

    def select(self, cols: str = "*"):
        self._select = cols
        return self

    def eq(self, col: str, val):
        # PostgREST requires lowercase booleans (eq.true / eq.false)
        if isinstance(val, bool):
            val = "true" if val else "false"
        self._filters[col] = f"eq.{val}"
        return self

    def like(self, col: str, pattern: str):
        self._filters[col] = f"like.{pattern}"
        return self

    def gte(self, col: str, val):
        self._filters[col] = f"gte.{val}"
        return self

    def lte(self, col: str, val):
        self._filters[col] = f"lte.{val}"
        return self

    def not_(self):
        return _NotChain(self)

    def is_(self, col: str, val):
        self._filters[col] = f"is.{val}"
        return self

    def order(self, col: str, desc: bool = False):
        self._order.append(f"{col}.{'desc' if desc else 'asc'}")
        return self

    def limit(self, n: int):
        self._limit = n
        return self

    def upsert(self, rows: list[dict], on_conflict: str = ""):
        self._client.upsert(self._table, rows, on_conflict)
        return _Result(None)

    def execute(self) -> "_Result":
        params: dict = {"select": self._select}
        params.update(self._filters)
        if self._order:
            params["order"] = ",".join(self._order)
        if self._limit:
            params["limit"] = str(self._limit)
        r = httpx.get(
            self._client._rest(self._table),
            headers={**self._client.headers, "Prefer": ""},
            params=params,
            timeout=30,
        )
        r.raise_for_status()
        data = r.json()
        return _Result(data)

    def single(self):
        self._limit = 1
        result = self.execute()
        return _SingleResult(result.data[0] if result.data else None)


class _NotChain:
    def __init__(self, query: _TableQuery):
        self._q = query

    def is_(self, col: str, val):
        self._q._filters[col] = f"not.is.{val}"
        return self._q


class _Result:
    def __init__(self, data):
        self.data = data or []


class _SingleResult:
    def __init__(self, data):
        self.data = data


@lru_cache
def get_supabase() -> SupabaseClient:
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_SERVICE_KEY"]
    return SupabaseClient(url, key)


# Settings still needed by services
class Settings:
    bcra_api_base: str = os.environ.get("BCRA_API_BASE", "https://api.bcra.gob.ar")


@lru_cache
def get_settings() -> Settings:
    return Settings()
