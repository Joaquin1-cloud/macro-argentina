"""
Script de una sola ejecución para poblar metadatos de series en Supabase.

Agrega: nombre_corto, descripcion, tema, es_favorita, orden_display

Uso:
    python -m ingestion.populate_metadata
    python -m ingestion.populate_metadata --dry-run
    python -m ingestion.populate_metadata --list   # solo imprime las series sin matchear
"""

import argparse
import os
import sys
from collections import defaultdict
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent.parent / ".env")

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_KEY"]

REST_BASE = f"{SUPABASE_URL.rstrip('/')}/rest/v1"
HEADERS = {
    "apikey":        SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type":  "application/json",
    "Prefer":        "return=minimal",
}


# ── Definición de metadatos ────────────────────────────────────────────────
#
# Cada entrada es un dict con:
#   categoria  — filtra por categoria exacta (o None para cualquiera)
#   contiene   — lista de fragmentos; la serie debe contener TODOS (case-insensitive)
#   excluye    — lista de fragmentos que NO debe contener (opcional)
#   nombre_corto, descripcion, tema, es_favorita, orden_display
#
# El script aplica la PRIMERA regla que matchea cada serie.
# Ordenar de más específico a más general.

REGLAS: list[dict] = [

    # ── Tipo de cambio y reservas ─────────────────────────────────────────
    {
        "categoria": "Tipos de Cambio",
        "contiene": ["vendedor"],
        "excluye": ["billete", "referencia", "informal", "blue", "mep", "ccl"],
        "nombre_corto": "TC Oficial (venta)",
        "descripcion": "Tipo de cambio oficial minorista, precio vendedor del BCRA",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": True,
        "orden_display": 1,
    },
    {
        "categoria": "Tipos de Cambio",
        "contiene": ["comprador"],
        "excluye": ["billete", "referencia"],
        "nombre_corto": "TC Oficial (compra)",
        "descripcion": "Tipo de cambio oficial minorista, precio comprador del BCRA",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": False,
        "orden_display": 2,
    },
    {
        "categoria": "Tipos de Cambio",
        "contiene": ["referencia"],
        "nombre_corto": "TC de Referencia",
        "descripcion": "Tipo de cambio de referencia BCRA (promedio mayorista)",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": False,
        "orden_display": 3,
    },
    {
        "categoria": "Tipos de Cambio",
        "contiene": ["mayorista"],
        "nombre_corto": "TC Mayorista",
        "descripcion": "Tipo de cambio mayorista (comunicación A 3500)",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": False,
        "orden_display": 4,
    },
    {
        "categoria": "Tipos de Cambio",
        "contiene": [],
        "nombre_corto": "Tipo de Cambio",
        "descripcion": "Serie de tipo de cambio del BCRA",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": False,
        "orden_display": 5,
    },
    {
        "categoria": "Reservas Internacionales",
        "contiene": ["total", "brut"],
        "nombre_corto": "Reservas brutas",
        "descripcion": "Reservas internacionales brutas del BCRA (millones USD)",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": True,
        "orden_display": 10,
    },
    {
        "categoria": "Reservas Internacionales",
        "contiene": ["neta"],
        "nombre_corto": "Reservas netas",
        "descripcion": "Reservas internacionales netas (excluye swaps y encajes)",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": True,
        "orden_display": 11,
    },
    {
        "categoria": "Reservas Internacionales",
        "contiene": ["deg", "dsg", "derechos especiales"],
        "nombre_corto": "DEGs",
        "descripcion": "Derechos Especiales de Giro (FMI)",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": False,
        "orden_display": 12,
    },
    {
        "categoria": "Reservas Internacionales",
        "contiene": ["oro"],
        "nombre_corto": "Oro (reservas)",
        "descripcion": "Tenencias de oro en reservas internacionales",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": False,
        "orden_display": 13,
    },
    {
        "categoria": "Reservas Internacionales",
        "contiene": [],
        "nombre_corto": "Reservas internacionales",
        "descripcion": "Serie de reservas internacionales del BCRA",
        "tema": "Tipo de cambio y reservas",
        "es_favorita": False,
        "orden_display": 15,
    },

    # ── Política monetaria ────────────────────────────────────────────────
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["base monetaria", "total"],
        "nombre_corto": "Base monetaria",
        "descripcion": "Base monetaria total (circulante + depósitos en BCRA)",
        "tema": "Política monetaria",
        "es_favorita": True,
        "orden_display": 1,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["m1"],
        "excluye": ["privad"],
        "nombre_corto": "M1",
        "descripcion": "M1 total: circulante + depósitos a la vista",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 2,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["m1", "privad"],
        "nombre_corto": "M1 privado",
        "descripcion": "M1 del sector privado",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 3,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["m2"],
        "excluye": ["privad"],
        "nombre_corto": "M2",
        "descripcion": "M2 total: M1 + depósitos a plazo",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 4,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["m2", "privad"],
        "nombre_corto": "M2 privado",
        "descripcion": "M2 del sector privado",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 5,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["m3"],
        "excluye": ["privad"],
        "nombre_corto": "M3",
        "descripcion": "M3 total: M2 + depósitos en moneda extranjera",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 6,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["m3", "privad"],
        "nombre_corto": "M3 privado",
        "descripcion": "M3 del sector privado",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 7,
    },
    {
        "categoria": "Factores Base Monetaria",
        "contiene": ["sector público", "tesoro", "gobierno"],
        "nombre_corto": "BM: Sector público",
        "descripcion": "Factor de variación de la base monetaria: sector público",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 20,
    },
    {
        "categoria": "Factores Base Monetaria",
        "contiene": ["sector externo", "reservas"],
        "nombre_corto": "BM: Sector externo",
        "descripcion": "Factor de variación de la base monetaria: sector externo",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 21,
    },
    {
        "categoria": "Factores Base Monetaria",
        "contiene": [],
        "nombre_corto": "Factores de la BM",
        "descripcion": "Factores de variación de la base monetaria",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 25,
    },

    # ── Tasas de interés ──────────────────────────────────────────────────
    {
        "categoria": "Tasas de Interés",
        "contiene": ["badlar", "privad"],
        "nombre_corto": "Tasa BADLAR privada",
        "descripcion": "BADLAR de bancos privados (depósitos >1 millón, 30-35 días)",
        "tema": "Tasas de interés",
        "es_favorita": True,
        "orden_display": 1,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": ["badlar"],
        "excluye": ["privad"],
        "nombre_corto": "Tasa BADLAR total",
        "descripcion": "BADLAR total del sistema financiero",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 2,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": ["activa", "privad"],
        "nombre_corto": "Tasa activa privada",
        "descripcion": "Tasa activa de bancos privados (préstamos)",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 3,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": ["activa"],
        "excluye": ["privad"],
        "nombre_corto": "Tasa activa",
        "descripcion": "Tasa de interés activa del sistema financiero",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 4,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": ["pasiva"],
        "nombre_corto": "Tasa pasiva",
        "descripcion": "Tasa de interés pasiva (captación de depósitos)",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 5,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": ["plazo fijo", "30"],
        "nombre_corto": "Tasa plazo fijo 30d",
        "descripcion": "Tasa de plazo fijo a 30 días (promedio)",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 6,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": ["plazo fijo"],
        "excluye": ["30"],
        "nombre_corto": "Tasa plazo fijo",
        "descripcion": "Tasa de plazo fijo (promedio del sistema)",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 7,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": ["política monetaria", "leliq", "leliqs"],
        "nombre_corto": "Tasa de política monetaria",
        "descripcion": "Tasa de política monetaria del BCRA (LELIQ / pases)",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 8,
    },
    {
        "categoria": "Tasas de Interés",
        "contiene": [],
        "nombre_corto": "Tasa de interés",
        "descripcion": "Tasa de interés del sistema financiero",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 10,
    },
    {
        "categoria": "LEBAC",
        "contiene": [],
        "nombre_corto": "Tasa LEBAC",
        "descripcion": "Letras del Banco Central (tasa en mercado secundario)",
        "tema": "Tasas de interés",
        "es_favorita": False,
        "orden_display": 15,
    },

    # ── Depósitos y crédito ───────────────────────────────────────────────
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["depósito", "plazo"],
        "excluye": ["dólar", "usd", "moneda extran"],
        "nombre_corto": "Depósitos a plazo (pesos)",
        "descripcion": "Depósitos a plazo fijo en pesos del sector privado",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 1,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["depósito", "plazo", "dólar"],
        "nombre_corto": "Depósitos a plazo (USD)",
        "descripcion": "Depósitos a plazo fijo en dólares",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 2,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["depósito", "cuenta corriente"],
        "nombre_corto": "Depósitos cta. cte.",
        "descripcion": "Depósitos en cuenta corriente del sector privado",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 3,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["depósito", "caja de ahorro"],
        "nombre_corto": "Depósitos caja ahorro",
        "descripcion": "Depósitos en caja de ahorro del sector privado",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 4,
    },
    {
        "categoria": "Agregados Monetarios",
        "contiene": ["depósito"],
        "nombre_corto": "Depósitos totales",
        "descripcion": "Depósitos totales del sistema financiero",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 5,
    },
    {
        "categoria": "Préstamos",
        "contiene": ["sector privado", "total"],
        "excluye": ["irregular", "cartera"],
        "nombre_corto": "Crédito sector privado",
        "descripcion": "Préstamos totales al sector privado no financiero",
        "tema": "Depósitos y crédito",
        "es_favorita": True,
        "orden_display": 10,
    },
    {
        "categoria": "Préstamos",
        "contiene": ["hipotecar"],
        "nombre_corto": "Préstamos hipotecarios",
        "descripcion": "Préstamos hipotecarios al sector privado",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 11,
    },
    {
        "categoria": "Préstamos",
        "contiene": ["personal"],
        "nombre_corto": "Préstamos personales",
        "descripcion": "Préstamos personales al sector privado",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 12,
    },
    {
        "categoria": "Préstamos",
        "contiene": ["irregular", "cartera", "privad"],
        "nombre_corto": "Irregularidad de cartera",
        "descripcion": "Ratio de cartera irregular sobre cartera total (sector privado)",
        "tema": "Depósitos y crédito",
        "es_favorita": True,
        "orden_display": 20,
    },
    {
        "categoria": "Préstamos",
        "contiene": ["irregular"],
        "nombre_corto": "Cartera irregular",
        "descripcion": "Indicador de irregularidad de cartera del sistema financiero",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 21,
    },
    {
        "categoria": "Préstamos",
        "contiene": [],
        "nombre_corto": "Préstamos",
        "descripcion": "Préstamos del sistema financiero",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 25,
    },
    {
        "categoria": "Indicadores Financieros",
        "contiene": ["irregular"],
        "nombre_corto": "Irregularidad (indicador)",
        "descripcion": "Indicador de irregularidad de cartera",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 22,
    },
    {
        "categoria": "Indicadores Financieros",
        "contiene": ["liquidez"],
        "nombre_corto": "Liquidez bancaria",
        "descripcion": "Indicador de liquidez del sistema financiero",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 30,
    },
    {
        "categoria": "Indicadores Financieros",
        "contiene": [],
        "nombre_corto": "Indicador financiero",
        "descripcion": "Indicador financiero del sistema bancario",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 35,
    },

    # ── Precios y salarios ────────────────────────────────────────────────
    {
        "categoria": "CER / UVA / UVI",
        "contiene": ["cer"],
        "nombre_corto": "CER",
        "descripcion": "Coeficiente de Estabilización de Referencia (inflación minorista)",
        "tema": "Precios y salarios",
        "es_favorita": True,
        "orden_display": 1,
    },
    {
        "categoria": "CER / UVA / UVI",
        "contiene": ["uva"],
        "excluye": ["uvi"],
        "nombre_corto": "UVA",
        "descripcion": "Unidad de Valor Adquisitivo (ajuste hipotecario)",
        "tema": "Precios y salarios",
        "es_favorita": True,
        "orden_display": 2,
    },
    {
        "categoria": "CER / UVA / UVI",
        "contiene": ["uvi"],
        "nombre_corto": "UVI",
        "descripcion": "Unidad de Vivienda (índice de la construcción)",
        "tema": "Precios y salarios",
        "es_favorita": False,
        "orden_display": 3,
    },
    {
        "categoria": "CER / UVA / UVI",
        "contiene": [],
        "nombre_corto": "Índice CER/UVA",
        "descripcion": "Índice de precios del BCRA",
        "tema": "Precios y salarios",
        "es_favorita": False,
        "orden_display": 5,
    },
    {
        "categoria": "Series Históricas",
        "contiene": ["ipc", "precio", "inflac"],
        "nombre_corto": "IPC (histórico)",
        "descripcion": "Índice de precios al consumidor (serie histórica)",
        "tema": "Precios y salarios",
        "es_favorita": False,
        "orden_display": 10,
    },
    {
        "categoria": "Series Históricas",
        "contiene": ["salario", "sueldo", "remunerac"],
        "nombre_corto": "Salarios (histórico)",
        "descripcion": "Índice de salarios o remuneraciones (serie histórica)",
        "tema": "Precios y salarios",
        "es_favorita": False,
        "orden_display": 11,
    },

    # ── Sector externo ────────────────────────────────────────────────────
    {
        "categoria": "Balance BCRA",
        "contiene": ["activos externos", "reservas"],
        "nombre_corto": "Activos externos netos",
        "descripcion": "Activos externos netos del BCRA (balance)",
        "tema": "Sector externo",
        "es_favorita": False,
        "orden_display": 1,
    },
    {
        "categoria": "Balance BCRA",
        "contiene": ["swap", "china"],
        "nombre_corto": "Swap con China",
        "descripcion": "Swap de monedas con el Banco Popular de China",
        "tema": "Sector externo",
        "es_favorita": False,
        "orden_display": 5,
    },
    {
        "categoria": "Balance BCRA",
        "contiene": [],
        "nombre_corto": "Balance BCRA",
        "descripcion": "Ítem del balance del Banco Central de la República Argentina",
        "tema": "Sector externo",
        "es_favorita": False,
        "orden_display": 10,
    },
    {
        "categoria": "Series Históricas",
        "contiene": ["export"],
        "nombre_corto": "Exportaciones (histórico)",
        "descripcion": "Exportaciones (serie histórica)",
        "tema": "Sector externo",
        "es_favorita": False,
        "orden_display": 15,
    },
    {
        "categoria": "Series Históricas",
        "contiene": ["import"],
        "nombre_corto": "Importaciones (histórico)",
        "descripcion": "Importaciones (serie histórica)",
        "tema": "Sector externo",
        "es_favorita": False,
        "orden_display": 16,
    },
    {
        "categoria": "Series Históricas",
        "contiene": ["balanza", "comercial"],
        "nombre_corto": "Balanza comercial",
        "descripcion": "Balanza comercial (exportaciones - importaciones)",
        "tema": "Sector externo",
        "es_favorita": False,
        "orden_display": 17,
    },
    {
        "categoria": "Series Históricas",
        "contiene": [],
        "nombre_corto": "Serie histórica",
        "descripcion": "Serie histórica del BCRA",
        "tema": "Sector externo",
        "es_favorita": False,
        "orden_display": 20,
    },

    # ── Otros (sin tema asignado aún) ─────────────────────────────────────
    {
        "categoria": "Encajes",
        "contiene": [],
        "nombre_corto": "Encajes",
        "descripcion": "Exigencia de encajes del sistema financiero",
        "tema": "Política monetaria",
        "es_favorita": False,
        "orden_display": 30,
    },
    {
        "categoria": "Rentabilidad Financiera",
        "contiene": [],
        "nombre_corto": "Rentabilidad bancaria",
        "descripcion": "Indicador de rentabilidad del sistema financiero",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 40,
    },
    {
        "categoria": "Situación Patrimonial",
        "contiene": [],
        "nombre_corto": "Situación patrimonial",
        "descripcion": "Ítem de la situación patrimonial del sistema financiero",
        "tema": "Depósitos y crédito",
        "es_favorita": False,
        "orden_display": 45,
    },
]


# ── Funciones ──────────────────────────────────────────────────────────────

def fetch_all_series() -> list[dict]:
    """Fetch all active series from Supabase."""
    r = httpx.get(
        f"{REST_BASE}/series",
        headers={**HEADERS, "Prefer": ""},
        params={"select": "id,nombre,categoria,nombre_corto", "activa": "eq.true", "limit": "5000"},
        timeout=30,
    )
    r.raise_for_status()
    return r.json()


def match_regla(serie: dict, regla: dict) -> bool:
    """True si la serie cumple los criterios de la regla."""
    nombre_lower = serie["nombre"].lower()
    cat = serie.get("categoria", "")

    if regla.get("categoria") and regla["categoria"] != cat:
        return False

    for frag in regla.get("contiene", []):
        if frag.lower() not in nombre_lower:
            return False

    for frag in regla.get("excluye", []):
        if frag.lower() in nombre_lower:
            return False

    return True


def patch_serie(serie_id: str, payload: dict) -> bool:
    """Patch a single series row in Supabase."""
    r = httpx.patch(
        f"{REST_BASE}/series",
        headers=HEADERS,
        params={"id": f"eq.{serie_id}"},
        json=payload,
        timeout=15,
    )
    return r.status_code in (200, 204)


def main():
    parser = argparse.ArgumentParser(description="Poblar metadatos de series en Supabase")
    parser.add_argument("--dry-run", action="store_true", help="Mostrar cambios sin escribir")
    parser.add_argument("--list", action="store_true", help="Listar series por categoría y salir")
    args = parser.parse_args()

    print("Fetching series desde Supabase…")
    series = fetch_all_series()
    print(f"  {len(series)} series encontradas.\n")

    if args.list:
        by_cat: dict[str, list] = defaultdict(list)
        for s in series:
            by_cat[s["categoria"]].append(s["nombre"])
        for cat, nombres in sorted(by_cat.items()):
            print(f"\n── {cat} ({len(nombres)}) ──")
            for n in sorted(nombres):
                print(f"   {n}")
        return

    # ── Aplicar reglas ────────────────────────────────────────────────────
    updates: list[tuple[dict, dict]] = []   # (serie, metadata)
    sin_match: list[dict] = []

    for serie in series:
        matched = False
        for regla in REGLAS:
            if match_regla(serie, regla):
                metadata = {
                    "nombre_corto":  regla["nombre_corto"],
                    "descripcion":   regla["descripcion"],
                    "tema":          regla["tema"],
                    "es_favorita":   regla["es_favorita"],
                    "orden_display": regla["orden_display"],
                }
                updates.append((serie, metadata))
                matched = True
                break
        if not matched:
            sin_match.append(serie)

    # ── Estadísticas ──────────────────────────────────────────────────────
    print(f"Series con match:    {len(updates)}")
    print(f"Series sin match:    {len(sin_match)}")
    print()

    # Conteo por tema
    by_tema: dict[str, int] = defaultdict(int)
    for _, meta in updates:
        by_tema[meta["tema"]] += 1
    for tema, count in sorted(by_tema.items()):
        print(f"  {tema}: {count} series")
    print()

    if sin_match:
        print("── Series SIN match (categoría | nombre) ──")
        for s in sin_match:
            print(f"  [{s['categoria']}]  {s['nombre']}")
        print()

    if args.dry_run:
        print("[DRY RUN] No se escribió nada.")
        return

    # ── Escribir a Supabase ───────────────────────────────────────────────
    ok = err = 0
    for serie, meta in updates:
        success = patch_serie(serie["id"], meta)
        if success:
            ok += 1
        else:
            err += 1
            print(f"  ERROR patch: {serie['nombre']}")

    print(f"\nActualizaciones: {ok} OK, {err} errores.")

    if ok < 40:
        print(f"\n⚠️  Solo se actualizaron {ok} series (se esperaban ≥40).")
        print("   Ejecutá con --list para ver los nombres reales y ajustar las reglas.")
    else:
        print(f"\n✓  Metadatos cargados correctamente ({ok} series actualizadas).")


if __name__ == "__main__":
    main()
