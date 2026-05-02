"""
Excel parser for apendice8.xlsx (BCRA historical data).

Sheet structure (common across all sheets):
  - Rows 1..N   : titles + multi-level human-readable headers
  - Row N+1     : API IDs  (format "XX.X_CODE_...", col-0 is time "_IT_" / "_ICE_TIEMPO_")
  - Row N+2..   : data     (col-0 = date, rest = numeric values)
"""

import re
import openpyxl
from datetime import datetime, date
from typing import Optional

API_ID_RE  = re.compile(r"^\d+\.\d+_")
TIME_COL_RE = re.compile(r"_IT_|_ICE_TIEMPO_")
DAILY_RE    = re.compile(r"_D_")
NOISE_VALS  = {"volver al indice", "none", ""}

SHEET_CATEGORIES: dict[str, str] = {
    "8.1 Tasas de interes":            "Tasas de Interés",
    "8.2 Agregados monetarios":        "Agregados Monetarios",
    "8.3 Prest. de Entidades finac.":  "Préstamos",
    "8.4 Res. Int. y Pasivos BCRA":    "Reservas Internacionales",
    "8.5 Exigencia encajes":           "Encajes",
    "8.6 CER, UVA y UVI":             "CER / UVA / UVI",
    "8.7 Series historicas":           "Series Históricas",
    "8.8. Tipos de cambio historicos": "Tipos de Cambio",
    "8.9 Balance BCRA":                "Balance BCRA",
    "8.10 Lebac mercado secundario":   "LEBAC",
    "8.11 Factores Base Monetaria":    "Factores Base Monetaria",
    "8.12 Indicadores financieros":    "Indicadores Financieros",
    "8.13 Rentabilidad financiera":    "Rentabilidad Financiera",
    "8.14 Situacion Patrimonial":      "Situación Patrimonial",
}

UNIT_KEYWORDS = ["millones", "miles", "% nominal", "porcentaje", "usd", "pesos", "$/usd"]


def _is_title_row(row: tuple) -> bool:
    """
    True if this row is a title/decoration row rather than an actual column header.
    Heuristic: a title row has at most 2 non-None cells, all in the first few columns.
    """
    non_none = [(j, c) for j, c in enumerate(row) if c is not None]
    if not non_none:
        return True
    # Filter out noise values
    real = [(j, c) for j, c in non_none if str(c).strip().lower() not in NOISE_VALS]
    if not real:
        return True
    # Title row: only 1-2 values and all in columns 0-2
    if len(real) <= 2 and all(j <= 2 for j, _ in real):
        return True
    return False


def _readable_name(header_rows: list[tuple], col_idx: int) -> str:
    """
    Build a human-readable label for column col_idx by scanning header rows.
    Skips title rows and walks left for merged cells.
    """
    parts: list[str] = []
    for row in header_rows:
        if _is_title_row(row):
            continue
        val: Optional[str] = None
        for j in range(col_idx, -1, -1):
            if j < len(row) and row[j] is not None:
                candidate = str(row[j]).strip()
                if candidate.lower() not in NOISE_VALS:
                    val = candidate
                    break
        if val and val not in parts:
            parts.append(val)
    return " > ".join(parts) if parts else f"col_{col_idx}"


def _detect_unit(header_rows: list[tuple], col_idx: int) -> str:
    """Look for a unit string in any header row for this column."""
    for row in header_rows:
        for j in range(col_idx, -1, -1):
            if j < len(row) and row[j] is not None:
                v = str(row[j]).lower()
                if any(kw in v for kw in UNIT_KEYWORDS):
                    return str(row[j]).strip()
                break  # only check nearest non-None per row
    return "N/D"


def _to_date(val) -> Optional[date]:
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    if isinstance(val, str):
        for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y"):
            try:
                return datetime.strptime(val, fmt).date()
            except ValueError:
                continue
    return None


def parse_sheet(
    ws,
    sheet_name: str,
) -> tuple[list[dict], list[tuple]]:
    """
    Returns:
        series_list : list of series-metadata dicts
        data_points : list of (api_id_excel, date, float) tuples
    """
    rows = list(ws.iter_rows(values_only=True))

    # -- 1. Find the API-ID row --
    api_row_idx: Optional[int] = None
    for i, row in enumerate(rows):
        non_none = [c for c in row if c is not None]
        if non_none and isinstance(non_none[0], str) and API_ID_RE.match(non_none[0]):
            api_row_idx = i
            break

    if api_row_idx is None:
        print(f"  [SKIP] No API-ID row in '{sheet_name}'")
        return [], []

    api_ids     = rows[api_row_idx]
    header_rows = rows[:api_row_idx]
    data_rows   = rows[api_row_idx + 1 :]

    # -- 2. Map columns --
    date_col: Optional[int] = None
    series_cols: list[tuple[int, str]] = []   # (col_index, api_id)

    for j, cell in enumerate(api_ids):
        if cell is None:
            continue
        s = str(cell)
        if TIME_COL_RE.search(s):
            date_col = j
        elif API_ID_RE.match(s):
            series_cols.append((j, s))

    if date_col is None:
        date_col = 0  # fallback

    category = SHEET_CATEGORIES.get(sheet_name, sheet_name)

    # -- 3. Build series catalog --
    series_list: list[dict] = []
    for col_idx, api_id in series_cols:
        frecuencia = "diaria" if DAILY_RE.search(api_id) else "mensual"
        series_list.append(
            {
                "api_id_excel": api_id,
                "nombre":       _readable_name(header_rows, col_idx),
                "categoria":    category,
                "subcategoria": None,
                "unidad":       _detect_unit(header_rows, col_idx),
                "frecuencia":   frecuencia,
                "fuente":       "excel_bcra",
                "activa":       True,
            }
        )

    # -- 4. Extract data points --
    data_points: list[tuple] = []
    for row in data_rows:
        if not row or all(c is None for c in row):
            continue
        raw_date = row[date_col] if date_col < len(row) else None
        d = _to_date(raw_date)
        if d is None:
            continue
        for col_idx, api_id in series_cols:
            if col_idx < len(row):
                val = row[col_idx]
                if val is not None and isinstance(val, (int, float)):
                    data_points.append((api_id, d, float(val)))

    return series_list, data_points


def parse_excel(file_path: str) -> tuple[list[dict], list[tuple]]:
    """
    Parse all sheets in apendice8.xlsx.

    Returns:
        all_series : deduplicated list of series-metadata dicts
        all_data   : list of (api_id_excel, date, value) tuples
    """
    wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)

    seen_ids:  dict[str, dict]  = {}
    all_data:  list[tuple]      = []

    for sheet_name in wb.sheetnames[1:]:   # skip 'Indice'
        print(f"Parsing '{sheet_name}' …")
        ws = wb[sheet_name]
        catalog, data = parse_sheet(ws, sheet_name)
        for s in catalog:
            aid = s["api_id_excel"]
            if aid not in seen_ids:
                seen_ids[aid] = s
        all_data.extend(data)
        print(f"  -> {len(catalog)} series, {len(data):,} data points")

    wb.close()
    print(f"\nTotal: {len(seen_ids)} unique series, {len(all_data):,} data points")
    return list(seen_ids.values()), all_data
