"""
Data fusion layer: merges historical Supabase data with live BCRA API data.

Priority rule (from planificacion_macro_argentina):
  1. Supabase (Excel-derived) data has precedence for dates it covers.
  2. BCRA API fills in dates beyond Supabase's coverage.
  3. On overlap for the same date → Supabase wins.
"""

import logging
from datetime import date, timedelta
from typing import Optional

from database import get_supabase
from services.bcra_api import get_variable_data

logger = logging.getLogger(__name__)


async def get_fused_series(
    serie_id: str,
    fecha_desde: Optional[date] = None,
    fecha_hasta: Optional[date] = None,
) -> list[dict]:
    """
    Return a unified list of {"fecha": date, "valor": float, "fuente": str}
    for the requested serie, applying the fusion priority rule.
    """
    sb = get_supabase()

    # -- 1. Pull Supabase data --
    query = sb.table("datos").select("fecha, valor").eq("serie_id", serie_id)
    if fecha_desde:
        query = query.gte("fecha", fecha_desde.isoformat())
    if fecha_hasta:
        query = query.lte("fecha", fecha_hasta.isoformat())
    query = query.order("fecha")
    sb_rows = query.execute().data   # [{"fecha": "YYYY-MM-DD", "valor": ...}]

    # Build lookup: date_str -> valor
    sb_map: dict[str, float] = {r["fecha"]: r["valor"] for r in sb_rows}

    # -- 2. Pull API data if the serie has an id_api --
    serie_meta = (
        sb.table("series")
        .select("id_api, nombre, unidad")
        .eq("id", serie_id)
        .single()
        .data
    )
    api_rows: list[dict] = []

    if serie_meta and serie_meta.get("id_api"):
        id_var = int(serie_meta["id_api"])
        serie_nombre = serie_meta.get("nombre", serie_id)

        # Determine the date range to ask the API for
        if sb_rows:
            # Start from the day after Supabase's last date
            last_sb = date.fromisoformat(sb_rows[-1]["fecha"])
            api_from = last_sb + timedelta(days=1)
        else:
            api_from = fecha_desde or date(2003, 1, 1)

        api_to = fecha_hasta or date.today()

        if api_from <= api_to:
            try:
                raw = await get_variable_data(id_var, api_from, api_to)
                api_rows = raw
            except Exception as exc:
                # Don't fail the whole request if the API is down
                logger.warning("[fusion] BCRA API error for id_api=%s (%s): %s", id_var, serie_nombre, exc)

            # ── Diagnostic: log values around the join point ──────────────────
            if sb_rows and api_rows:
                last_sb_vals = sb_rows[-5:]
                first_api_vals = api_rows[:5]

                logger.info(
                    "[fusion] JOIN POINT for '%s' (id_api=%s)\n"
                    "  Last 5 Supabase values:\n%s\n"
                    "  First 5 API values:\n%s",
                    serie_nombre, id_var,
                    "\n".join(f"    {r['fecha']}: {r['valor']}" for r in last_sb_vals),
                    "\n".join(f"    {r['fecha']}: {r['valor']}" for r in first_api_vals),
                )

                # Scale-mismatch safeguard: warn if values are >10x different
                last_val = sb_rows[-1].get("valor")
                first_api_val = api_rows[0].get("valor") if api_rows else None
                if last_val and first_api_val and last_val != 0:
                    ratio = first_api_val / last_val
                    if ratio > 10 or ratio < 0.1:
                        logger.error(
                            "[fusion] SCALE MISMATCH DETECTED for '%s':\n"
                            "  Last Supabase value:  %s = %s\n"
                            "  First API value:      %s = %s\n"
                            "  Ratio: %.4f — possible unit mismatch (millones vs miles, etc.)\n"
                            "  → Supabase unidad: %s",
                            serie_nombre,
                            sb_rows[-1]["fecha"], last_val,
                            api_rows[0]["fecha"], first_api_val,
                            ratio,
                            serie_meta.get("unidad", "desconocida"),
                        )

    # -- 3. Merge: Supabase wins on overlap --
    merged: dict[str, dict] = {}

    for r in sb_rows:
        merged[r["fecha"]] = {"fecha": r["fecha"], "valor": r["valor"], "fuente": "supabase"}

    for r in api_rows:
        d = r["fecha"]
        if d not in merged:   # Supabase has priority
            merged[d] = {"fecha": d, "valor": r["valor"], "fuente": "api_bcra"}

    # -- 4. Apply date filters and sort --
    result = sorted(merged.values(), key=lambda x: x["fecha"])

    if fecha_desde:
        result = [r for r in result if r["fecha"] >= fecha_desde.isoformat()]
    if fecha_hasta:
        result = [r for r in result if r["fecha"] <= fecha_hasta.isoformat()]

    return result
