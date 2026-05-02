"""
Background updater: periodically fetches new data from the BCRA API
and writes it to Supabase for all active series that have an id_api.

Runs every 4 hours by default (configurable via UPDATE_INTERVAL_HOURS env var).
"""

import asyncio
import os
from datetime import date, timedelta

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from database import get_supabase
from services.bcra_api import get_variable_data

UPDATE_INTERVAL_HOURS = int(os.environ.get("UPDATE_INTERVAL_HOURS", "4"))
LOOKBACK_DAYS = 30   # always re-fetch last N days to catch revisions


async def update_series(sb, serie: dict) -> int:
    """Fetch and upsert recent data for one series. Returns number of rows written."""
    id_var = int(serie["id_api"])
    today  = date.today()
    from_d = today - timedelta(days=LOOKBACK_DAYS)

    try:
        rows = await get_variable_data(id_var, from_d, today)
    except Exception as exc:
        print(f"  [updater] Error fetching id_api={id_var}: {exc}")
        return 0

    if not rows:
        return 0

    payload = [
        {"serie_id": serie["id"], "fecha": r["fecha"], "valor": r["valor"]}
        for r in rows
        if r.get("valor") is not None
    ]
    if payload:
        sb.upsert("datos", payload, "serie_id,fecha")

    return len(payload)


async def run_update():
    """Update all active series that have a BCRA API id."""
    sb = get_supabase()
    series = (
        sb.table("series")
        .select("id, id_api, nombre")
        .eq("activa", True)
        .not_().is_("id_api", "null")
        .execute()
        .data
    )

    print(f"[updater] Updating {len(series)} API-backed series …")
    total = 0
    for s in series:
        n = await update_series(sb, s)
        total += n
        if n:
            print(f"  {s['nombre']}: {n} rows")

    print(f"[updater] Done — {total} rows upserted.")


def start_scheduler() -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler()
    scheduler.add_job(
        run_update,
        trigger="interval",
        hours=UPDATE_INTERVAL_HOURS,
        id="bcra_update",
        replace_existing=True,
    )
    scheduler.start()
    print(f"[updater] Scheduler started — every {UPDATE_INTERVAL_HOURS}h")
    return scheduler
