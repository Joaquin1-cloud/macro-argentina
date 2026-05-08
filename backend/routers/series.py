import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from database import get_supabase
from models import SerieOut

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/series", tags=["series"])


@router.get("", response_model=list[SerieOut])
def list_series(
    categoria:    Optional[str]  = Query(None),
    subcategoria: Optional[str]  = Query(None),
    fuente:       Optional[str]  = Query(None),
    tema:         Optional[str]  = Query(None),
    es_favorita:  Optional[bool] = Query(None),
    activa:       bool           = Query(True),
):
    try:
        sb = get_supabase()
        q  = sb.table("series").select("*").eq("activa", activa)

        if categoria:
            q = q.eq("categoria", categoria)
        if subcategoria:
            q = q.eq("subcategoria", subcategoria)
        if fuente:
            q = q.eq("fuente", fuente)
        if tema:
            q = q.eq("tema", tema)
        if es_favorita is not None:
            q = q.eq("es_favorita", es_favorita)

        rows = q.order("orden_display").order("nombre").execute().data
        return rows
    except Exception as exc:
        logger.exception("Error en list_series")
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/categorias")
def list_categorias():
    """Return distinct category / subcategory tree."""
    try:
        sb   = get_supabase()
        rows = (
            sb.table("series")
            .select("categoria, subcategoria")
            .eq("activa", True)
            .execute()
            .data
        )
        tree: dict[str, set] = {}
        for r in rows:
            cat  = r["categoria"]
            sub  = r.get("subcategoria")
            tree.setdefault(cat, set())
            if sub:
                tree[cat].add(sub)

        return [
            {"categoria": cat, "subcategorias": sorted(subs)}
            for cat, subs in sorted(tree.items())
        ]
    except Exception as exc:
        logger.exception("Error en list_categorias")
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/temas")
def list_temas():
    """Return distinct temas with series count."""
    try:
        sb   = get_supabase()
        rows = (
            sb.table("series")
            .select("tema")
            .eq("activa", True)
            .execute()
            .data
        )
        counts: dict[str, int] = {}
        for r in rows:
            t = r.get("tema")
            if t:
                counts[t] = counts.get(t, 0) + 1

        return [
            {"tema": tema, "count": count}
            for tema, count in sorted(counts.items())
        ]
    except Exception as exc:
        logger.exception("Error en list_temas")
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/{serie_id}", response_model=SerieOut)
def get_serie(serie_id: str):
    sb  = get_supabase()
    row = (
        sb.table("series")
        .select("*")
        .eq("id", serie_id)
        .single()
        .data
    )
    if not row:
        raise HTTPException(404, "Serie not found")
    return row
