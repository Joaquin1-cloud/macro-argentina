"""
Script de una sola ejecución para poblar nota_tecnica en las series clave.

Uso:
    python -m ingestion.populate_notas
    python -m ingestion.populate_notas --dry-run
"""

import argparse
import os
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

# ── Notas técnicas ─────────────────────────────────────────────────────────
#
# Cada entrada tiene:
#   nombre_corto  — coincide con nombre_corto exacto en Supabase (case-insensitive)
#   nota          — texto de la nota técnica

NOTAS: list[dict] = [
    {
        "nombre_corto": "TC Oficial",
        "nota": (
            "Tipo de cambio de referencia publicado diariamente por el BCRA (Com. A 3500). "
            "Corresponde al promedio de operaciones en el mercado mayorista. "
            "Desde diciembre 2023 refleja el tipo de cambio unificado post-unificación cambiaria."
        ),
    },
    {
        "nombre_corto": "Dólar libre (venta)",
        "nota": (
            "Cotización del mercado informal (dólar 'blue'). No es un tipo de cambio oficial. "
            "Se obtiene de fuentes periodísticas y de mercado. "
            "La brecha respecto al oficial es un indicador de presión cambiaria."
        ),
    },
    {
        "nombre_corto": "Reservas brutas",
        "nota": (
            "Stock total de activos externos del BCRA: oro, divisas, DEGs y depósitos en el exterior. "
            "Incluyen encajes bancarios en moneda extranjera y el swap con China (línea de crédito). "
            "No representan reservas de libre disponibilidad."
        ),
    },
    {
        "nombre_corto": "Reservas netas",
        "nota": (
            "Aproximación a las reservas de libre disponibilidad: reservas brutas menos encajes "
            "bancarios en moneda extranjera, swap con China y otros pasivos en divisas. "
            "El BCRA no publica esta cifra oficialmente; es una estimación de mercado."
        ),
    },
    {
        "nombre_corto": "Base monetaria",   # asignado via SQL fix
        "nota": (
            "Pasivo monetario del BCRA: suma de billetes y monedas en circulación más "
            "depósitos de entidades financieras en cuenta corriente en el BCRA. "
            "Es el agregado monetario más estrecho y de control directo del banco central."
        ),
    },
    {
        "nombre_corto": "Tasa BADLAR privada",
        "nota": (
            "Buenos Aires Deposits of Large Amount Rate: tasa de interés promedio que pagan "
            "los bancos privados por depósitos a plazo fijo de más de $1.000.000 a 30-35 días. "
            "Es la tasa de referencia del mercado de depósitos mayoristas en Argentina."
        ),
    },
    {
        "nombre_corto": "Crédito sector privado",
        "nota": (
            "Préstamos totales del sistema financiero al sector privado no financiero, "
            "expresados en términos nominales. Incluye adelantos, documentos, hipotecarios, "
            "prendarios, personales y tarjetas de crédito."
        ),
    },
    {
        "nombre_corto": "Irregularidad (indicador)",
        "nota": (
            "Porcentaje de la cartera de préstamos al sector privado en situación irregular "
            "(deudores clasificados en categorías 3, 4, 5 y 6 según normas del BCRA). "
            "Es el principal indicador de mora del sistema bancario argentino."
        ),
    },
    {
        "nombre_corto": "CER",
        "nota": (
            "Coeficiente de Estabilización de Referencia, publicado diariamente por el BCRA. "
            "Se actualiza en base a la variación del IPC publicado por el INDEC. "
            "Es la unidad de ajuste para contratos y títulos indexados por inflación."
        ),
    },
    {
        "nombre_corto": "UVA",
        "nota": (
            "Unidad de Valor Adquisitivo, creada en 2016 para indexar créditos hipotecarios. "
            "Se actualiza diariamente según el CER (y por ende el IPC del INDEC). "
            "El valor inicial fue equivalente a la milésima parte del costo de construcción promedio."
        ),
    },
    {
        "nombre_corto": "TC de Referencia",
        "nota": (
            "Tipo de cambio de referencia de la Comunicación A 3500 del BCRA. "
            "Corresponde al promedio ponderado de las operaciones en el mercado mayorista. "
            "Se utiliza como tipo de cambio oficial de referencia para contratos y liquidaciones."
        ),
    },
]


def get_all_series(client: httpx.Client) -> list[dict]:
    resp = client.get(
        f"{REST_BASE}/series",
        params={"select": "id,nombre,nombre_corto", "limit": "2000"},
        headers=HEADERS,
    )
    resp.raise_for_status()
    return resp.json()


def patch_serie(client: httpx.Client, serie_id: str, nota: str, dry_run: bool) -> bool:
    if dry_run:
        return True
    resp = client.patch(
        f"{REST_BASE}/series",
        params={"id": f"eq.{serie_id}"},
        headers=HEADERS,
        json={"nota_tecnica": nota},
    )
    return resp.status_code in (200, 204)


def main() -> None:
    parser = argparse.ArgumentParser(description="Poblar nota_tecnica en series clave")
    parser.add_argument("--dry-run", action="store_true", help="No escribe en Supabase")
    args = parser.parse_args()

    with httpx.Client(timeout=30) as client:
        all_series = get_all_series(client)

        # Índice: nombre_corto en minúsculas → serie
        nc_index: dict[str, dict] = {}
        for s in all_series:
            nc = (s.get("nombre_corto") or "").strip().lower()
            if nc:
                nc_index[nc] = s

        ok = 0
        not_found = []

        for entry in NOTAS:
            key = entry["nombre_corto"].strip().lower()
            serie = nc_index.get(key)

            if not serie:
                not_found.append(entry["nombre_corto"])
                continue

            success = patch_serie(client, serie["id"], entry["nota"], args.dry_run)
            if success:
                prefix = "[DRY-RUN] " if args.dry_run else ""
                print(f"{prefix}OK {entry['nombre_corto']}")
                ok += 1
            else:
                print(f"✗ Error actualizando '{entry['nombre_corto']}'")

        print(f"\n{'[DRY-RUN] ' if args.dry_run else ''}Actualizadas: {ok}/{len(NOTAS)}")

        if not_found:
            print("\nNo encontradas (verificar nombre_corto en Supabase):")
            for n in not_found:
                print(f"  - {n}")


if __name__ == "__main__":
    main()
