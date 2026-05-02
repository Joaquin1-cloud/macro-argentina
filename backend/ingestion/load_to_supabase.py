"""
Ingestion script: parse apendice8.xlsx and bulk-load data into Supabase.

Usage:
    python -m ingestion.load_to_supabase
    python -m ingestion.load_to_supabase --dry-run
    python -m ingestion.load_to_supabase --sheet "8.2 Agregados monetarios"
"""

import argparse
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent.parent / ".env")

SUPABASE_URL      = os.environ["SUPABASE_URL"]
SUPABASE_KEY      = os.environ["SUPABASE_SERVICE_KEY"]
EXCEL_PATH        = os.environ.get(
    "EXCEL_PATH",
    str(Path(__file__).parent.parent.parent
        / "DATOS PROYECTO/ECONOMIA.GOB/DINERO Y BANCOS+/apendice8.xlsx"),
)

BATCH_SIZE = 5_000   # rows per upsert call


def _supabase():
    from database import get_supabase
    return get_supabase()


def load_series(sb, series_list: list[dict], dry_run: bool) -> dict[str, str]:
    """
    Upsert series catalog and return mapping {api_id_excel -> uuid}.
    """
    print(f"\nUpserting {len(series_list)} series …")
    if dry_run:
        print("  [DRY RUN] skipped")
        return {}

    # Upsert in one call (small enough)
    payload = [
        {
            "api_id_excel": s["api_id_excel"],
            "nombre":       s["nombre"],
            "categoria":    s["categoria"],
            "subcategoria": s.get("subcategoria"),
            "unidad":       s.get("unidad", "N/D"),
            "frecuencia":   s["frecuencia"],
            "fuente":       s["fuente"],
            "activa":       s["activa"],
        }
        for s in series_list
    ]
    sb.upsert("series", payload, "api_id_excel")

    # Fetch back all IDs
    rows = sb.table("series").select("id,api_id_excel").execute().data
    return {r["api_id_excel"]: r["id"] for r in rows}


def load_data(sb, data_points: list[tuple], id_map: dict[str, str], dry_run: bool):
    """
    Upsert data points in batches.
    data_points: list of (api_id_excel, date, value)
    """
    # Filter to known series
    filtered = [
        {"serie_id": id_map[aid], "fecha": str(d), "valor": v}
        for aid, d, v in data_points
        if aid in id_map
    ]
    skipped = len(data_points) - len(filtered)
    print(f"\nUpserting {len(filtered):,} data points ({skipped:,} skipped — unknown series) …")

    if dry_run:
        print("  [DRY RUN] skipped")
        return

    total = 0
    for i in range(0, len(filtered), BATCH_SIZE):
        batch = filtered[i : i + BATCH_SIZE]
        sb.upsert("datos", batch, "serie_id,fecha")
        total += len(batch)
        pct = total / len(filtered) * 100
        print(f"  {total:>8,} / {len(filtered):,}  ({pct:.1f}%)", end="\r")

    print(f"\n  Done — {total:,} rows loaded.")


def main():
    parser = argparse.ArgumentParser(description="Load apendice8.xlsx → Supabase")
    parser.add_argument("--dry-run", action="store_true", help="Parse only, no writes")
    parser.add_argument("--sheet", help="Load only this sheet name")
    args = parser.parse_args()

    # Import here so the module is usable without openpyxl if needed
    from ingestion.excel_parser import parse_excel, parse_sheet
    import openpyxl

    if args.sheet:
        wb = openpyxl.load_workbook(EXCEL_PATH, read_only=True, data_only=True)
        ws = wb[args.sheet]
        series_list, data_points = parse_sheet(ws, args.sheet)
        wb.close()
    else:
        series_list, data_points = parse_excel(EXCEL_PATH)

    sb = _supabase()
    id_map = load_series(sb, series_list, dry_run=args.dry_run)
    load_data(sb, data_points, id_map, dry_run=args.dry_run)
    print("\nIngestion complete.")


if __name__ == "__main__":
    main()
