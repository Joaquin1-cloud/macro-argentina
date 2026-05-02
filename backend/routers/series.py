from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from database import get_supabase
from models import SerieOut

router = APIRouter(prefix="/series", tags=["series"])


@router.get("", response_model=list[SerieOut])
def list_series(
    categoria:    Optional[str] = Query(None),
    subcategoria: Optional[str] = Query(None),
    fuente:       Optional[str] = Query(None),
    activa:       bool          = Query(True),
):
    sb = get_supabase()
    q  = sb.table("series").select("*").eq("activa", activa)

    if categoria:
        q = q.eq("categoria", categoria)
    if subcategoria:
        q = q.eq("subcategoria", subcategoria)
    if fuente:
        q = q.eq("fuente", fuente)

    rows = q.order("categoria").order("nombre").execute().data
    return rows


@router.get("/categorias")
def list_categorias():
    """Return distinct category / subcategory tree."""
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
