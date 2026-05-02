from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query

from database import get_supabase
from models import DataPoint, SerieConDatos, KPI
from services.fusion import get_fused_series

router = APIRouter(prefix="/datos", tags=["datos"])

# IDs of KPI series (populated once series are loaded from Excel)
# Keys are human-readable labels, values are api_id_excel patterns to match.
KPI_SERIES_PATTERNS: list[dict] = [
    {"label": "Base Monetaria",          "api_id_pattern": "90.1_BMT_"},
    {"label": "Reservas Internacionales","api_id_pattern": "89.4_RESERVES_"},
    {"label": "Tipo de Cambio",          "api_id_pattern": "89.8_"},
    {"label": "M2 Privado",              "api_id_pattern": "90.1_AMTMA_0_0_39"},
]


@router.get("/{serie_id}", response_model=SerieConDatos)
async def get_datos(
    serie_id:    str,
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
    fused:       bool           = Query(True, description="Merge API data beyond Supabase coverage"),
):
    sb = get_supabase()
    serie_row = (
        sb.table("series").select("*").eq("id", serie_id).single().data
    )
    if not serie_row:
        raise HTTPException(404, "Serie not found")

    if fused:
        raw = await get_fused_series(serie_id, fecha_desde, fecha_hasta)
        datos = [DataPoint(fecha=r["fecha"], valor=r["valor"]) for r in raw]
    else:
        q = sb.table("datos").select("fecha, valor").eq("serie_id", serie_id)
        if fecha_desde:
            q = q.gte("fecha", fecha_desde.isoformat())
        if fecha_hasta:
            q = q.lte("fecha", fecha_hasta.isoformat())
        rows = q.order("fecha").execute().data
        datos = [DataPoint(fecha=r["fecha"], valor=r["valor"]) for r in rows]

    return SerieConDatos(serie=serie_row, datos=datos)


@router.get("/multi/batch")
async def get_multi(
    serie_ids:   str         = Query(..., description="Comma-separated serie UUIDs"),
    fecha_desde: Optional[date] = Query(None),
    fecha_hasta: Optional[date] = Query(None),
):
    """Return data for multiple series in one request."""
    ids = [s.strip() for s in serie_ids.split(",") if s.strip()]
    if len(ids) > 20:
        raise HTTPException(400, "Max 20 series per request")

    import asyncio
    results = await asyncio.gather(
        *[get_fused_series(sid, fecha_desde, fecha_hasta) for sid in ids]
    )
    return {sid: data for sid, data in zip(ids, results)}


@router.get("/kpis/home", response_model=list[KPI])
async def get_kpis():
    """
    Return current-value KPIs for the home page.
    Looks up the most recent data point + YoY variation for pinned series.
    """
    sb = get_supabase()

    # Fetch all pinned series by api_id_excel pattern
    kpis: list[KPI] = []

    for pin in KPI_SERIES_PATTERNS:
        pattern = pin["api_id_pattern"]
        rows = (
            sb.table("series")
            .select("id, nombre, categoria, unidad, fuente")
            .like("api_id_excel", f"{pattern}%")
            .eq("activa", True)
            .limit(1)
            .execute()
            .data
        )
        if not rows:
            continue
        s = rows[0]

        # Get last 13 months of data for YoY
        from datetime import timedelta
        today     = date.today()
        from_date = today - timedelta(days=400)
        data      = await get_fused_series(s["id"], from_date, today)
        if not data:
            continue

        latest    = data[-1]
        val_now   = latest["valor"]
        fecha_now = latest["fecha"]

        # Find value ~12 months ago
        target_str = date(
            int(fecha_now[:4]) - 1, int(fecha_now[5:7]), int(fecha_now[8:10])
        ).isoformat()
        # Get closest date
        candidates = [d for d in data if d["fecha"] <= target_str]
        val_ia = None
        if candidates and val_now is not None:
            old = candidates[-1]["valor"]
            if old and old != 0:
                val_ia = round((val_now / old - 1) * 100, 2)

        kpis.append(
            KPI(
                serie_id    = s["id"],
                nombre      = s["nombre"],
                categoria   = s["categoria"],
                unidad      = s.get("unidad"),
                valor_actual= val_now,
                fecha_actual= date.fromisoformat(fecha_now),
                variacion_ia= val_ia,
                fuente      = s["fuente"],
            )
        )

    return kpis
