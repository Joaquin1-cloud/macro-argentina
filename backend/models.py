from datetime import date
from typing import Optional
from pydantic import BaseModel


class SerieOut(BaseModel):
    id: str
    api_id_excel: Optional[str]
    id_api: Optional[str]
    nombre: str
    categoria: str
    subcategoria: Optional[str]
    unidad: Optional[str]
    frecuencia: str
    fuente: str
    activa: bool
    nombre_corto: Optional[str] = None
    descripcion: Optional[str] = None
    tema: Optional[str] = None
    es_favorita: bool = False
    orden_display: Optional[int] = None
    nota_tecnica: Optional[str] = None


class DataPoint(BaseModel):
    fecha: date
    valor: Optional[float]


class SerieConDatos(BaseModel):
    serie: SerieOut
    datos: list[DataPoint]


class KPI(BaseModel):
    serie_id: str
    nombre: str
    categoria: str
    unidad: Optional[str]
    valor_actual: Optional[float]
    fecha_actual: Optional[date]
    variacion_ia: Optional[float]   # interanual %
    fuente: str
