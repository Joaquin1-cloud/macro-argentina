"""
Client for the BCRA public API.

Base URL: https://api.bcra.gob.ar
Documented at: https://www.bcra.gob.ar/documentacion-apis/

Endpoints used:
  GET /estadisticas/v2.0/datosvariable/{id_variable}/{fecha_desde}/{fecha_hasta}
  GET /estadisticas/v2.0/principalesvariables
"""

from datetime import date, timedelta
from typing import Optional
import httpx

from database import get_settings


BASE_URL = "https://api.bcra.gob.ar"
TIMEOUT  = 20.0   # seconds


async def get_variable_data(
    id_variable: int,
    fecha_desde: date,
    fecha_hasta: date,
) -> list[dict]:
    """
    Fetch daily data for a BCRA variable.
    Returns list of {"fecha": "YYYY-MM-DD", "valor": float}.
    """
    url = (
        f"{BASE_URL}/estadisticas/v2.0/datosvariable"
        f"/{id_variable}"
        f"/{fecha_desde.isoformat()}"
        f"/{fecha_hasta.isoformat()}"
    )
    async with httpx.AsyncClient(timeout=TIMEOUT, verify=False) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        payload = resp.json()

    results = payload.get("results", [])
    return [
        {"fecha": r["fecha"][:10], "valor": r.get("valor")}
        for r in results
    ]


async def get_principales_variables() -> list[dict]:
    """Fetch the catalog of main BCRA variables."""
    url = f"{BASE_URL}/estadisticas/v2.0/principalesvariables"
    async with httpx.AsyncClient(timeout=TIMEOUT, verify=False) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        return resp.json().get("results", [])


async def get_recent_data(
    id_variable: int,
    days_back: int = 60,
) -> list[dict]:
    """Convenience: last N days for a variable."""
    today = date.today()
    from_date = today - timedelta(days=days_back)
    return await get_variable_data(id_variable, from_date, today)
