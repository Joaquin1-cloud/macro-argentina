"""Genera CAMBIOS ENTEROS 1.pdf con todos los cambios de las dos sesiones."""

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.enums import TA_LEFT, TA_CENTER
import os

OUTPUT = os.path.join(os.path.dirname(__file__), "CAMBIOS ENTEROS 1.pdf")

W, H = A4

doc = SimpleDocTemplate(
    OUTPUT,
    pagesize=A4,
    leftMargin=2.5*cm, rightMargin=2.5*cm,
    topMargin=2.5*cm, bottomMargin=2.5*cm,
)

styles = getSampleStyleSheet()

BRAND = colors.HexColor("#0ea5e9")
DARK  = colors.HexColor("#1e293b")
GRAY  = colors.HexColor("#64748b")
GREEN = colors.HexColor("#10b981")
RED   = colors.HexColor("#ef4444")
AMBER = colors.HexColor("#f59e0b")

title_style = ParagraphStyle("title", parent=styles["Normal"],
    fontSize=22, leading=28, textColor=DARK, spaceAfter=4, fontName="Helvetica-Bold")

subtitle_style = ParagraphStyle("subtitle", parent=styles["Normal"],
    fontSize=11, leading=16, textColor=GRAY, spaceAfter=18, fontName="Helvetica")

h1_style = ParagraphStyle("h1", parent=styles["Normal"],
    fontSize=15, leading=20, textColor=BRAND, spaceBefore=18, spaceAfter=6,
    fontName="Helvetica-Bold")

h2_style = ParagraphStyle("h2", parent=styles["Normal"],
    fontSize=12, leading=16, textColor=DARK, spaceBefore=12, spaceAfter=4,
    fontName="Helvetica-Bold")

body_style = ParagraphStyle("body", parent=styles["Normal"],
    fontSize=10, leading=15, textColor=DARK, spaceAfter=4, fontName="Helvetica")

code_style = ParagraphStyle("code", parent=styles["Normal"],
    fontSize=9, leading=13, textColor=colors.HexColor("#0f172a"),
    backColor=colors.HexColor("#f1f5f9"),
    fontName="Courier", leftIndent=12, rightIndent=12,
    spaceBefore=4, spaceAfter=4, borderPadding=6)

label_ok   = ParagraphStyle("ok",   parent=body_style, textColor=GREEN, fontName="Helvetica-Bold")
label_warn = ParagraphStyle("warn", parent=body_style, textColor=AMBER, fontName="Helvetica-Bold")

def h1(text): return Paragraph(text, h1_style)
def h2(text): return Paragraph(text, h2_style)
def p(text):  return Paragraph(text, body_style)
def code(text): return Paragraph(text.replace("\n", "<br/>").replace(" ", "&nbsp;"), code_style)
def sp(n=6):  return Spacer(1, n)
def hr():     return HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#e2e8f0"), spaceAfter=6, spaceBefore=6)

def badge(text, color):
    style = ParagraphStyle("badge", parent=body_style, textColor=color, fontName="Helvetica-Bold")
    return Paragraph(f"[{text}]", style)

def tabla_archivos(rows):
    data = [["Archivo", "Accion"]] + rows
    t = Table(data, colWidths=[11*cm, 5*cm])
    t.setStyle(TableStyle([
        ("BACKGROUND",  (0,0), (-1,0), BRAND),
        ("TEXTCOLOR",   (0,0), (-1,0), colors.white),
        ("FONTNAME",    (0,0), (-1,0), "Helvetica-Bold"),
        ("FONTSIZE",    (0,0), (-1,-1), 9),
        ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white, colors.HexColor("#f8fafc")]),
        ("GRID",        (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
        ("TOPPADDING",  (0,0), (-1,-1), 5),
        ("BOTTOMPADDING",(0,0), (-1,-1), 5),
        ("LEFTPADDING", (0,0), (-1,-1), 8),
    ]))
    return t

story = []

# ── Portada ────────────────────────────────────────────────────────────────
story += [
    sp(20),
    Paragraph("CAMBIOS ENTEROS 1", title_style),
    Paragraph("Macro Argentina Dashboard — Registro completo de cambios", subtitle_style),
    hr(),
    p("Este documento registra todos los cambios implementados en el dashboard en dos sesiones de trabajo: "
      "la primera orientada a mejorar la experiencia de usuario (UX), y la segunda a corregir bugs y "
      "agregar funcionalidades solicitadas por el equipo asesor."),
    sp(8),
    p("<b>Fecha:</b> Mayo 2026"),
    p("<b>Stack:</b> React + TypeScript (Vite) | FastAPI (Python) | Supabase (PostgreSQL) | Recharts | Tailwind CSS v3"),
    sp(30),
]

# ══════════════════════════════════════════════════════════════════════════
story += [h1("SESION 1 — Mejoras de UX y navegacion")]
story += [p("Implementacion de 5 pasos definidos en instrucciones_claude_code.pdf para redisenyar "
            "la navegacion y la home del dashboard.")]

# Paso 1
story += [hr(), h2("Paso 1 — Columnas de metadatos en Supabase (SQL)")]
story += [
    p("Se agregaron 5 columnas nuevas a la tabla <b>series</b> en Supabase:"),
    sp(4),
    code("ALTER TABLE series ADD COLUMN IF NOT EXISTS nombre_corto TEXT;\n"
         "ALTER TABLE series ADD COLUMN IF NOT EXISTS descripcion TEXT;\n"
         "ALTER TABLE series ADD COLUMN IF NOT EXISTS tema TEXT;\n"
         "ALTER TABLE series ADD COLUMN IF NOT EXISTS es_favorita BOOLEAN DEFAULT FALSE;\n"
         "ALTER TABLE series ADD COLUMN IF NOT EXISTS orden_display INTEGER;"),
    p("Estas columnas permiten agrupar series por tema, mostrar nombres cortos en la UI "
      "y definir un conjunto de series destacadas (~15) para la home por defecto."),
]

# Paso 2
story += [hr(), h2("Paso 2 — Script populate_metadata.py")]
story += [
    p("<b>Archivo nuevo:</b> backend/ingestion/populate_metadata.py"),
    p("Script de una sola ejecucion que asigna nombre_corto, descripcion, tema, es_favorita y "
      "orden_display a ~50 series usando matching por substring en el nombre tecnico del Excel. "
      "Admite flags --dry-run y --list."),
    p("<b>6 temas definidos:</b> Tipo de cambio y reservas | Politica monetaria | Tasas de interes | "
      "Depositos y credito | Precios y salarios | Sector externo"),
    p("Resultado: 40+ series asignadas. 5 series de Base Monetaria se completaron manualmente "
      "con SQL directo en Supabase."),
]

# Paso 3
story += [hr(), h2("Paso 3 — Nuevo selector de series (SeriesSelector.tsx)")]
story += [
    p("<b>Reescritura completa</b> del componente frontend/src/components/SeriesSelector.tsx."),
    p("Nueva UI en dos modos:"),
    p("&nbsp;&nbsp;<b>Modo constructor</b> (GraficoModal sin filtro): grilla de cards de tema con icono "
      "Lucide + descripcion + contador de series seleccionadas. Al hacer click en un tema, "
      "muestra lista de series con checkbox, badge 'Dest.' para es_favorita=true, y busqueda global "
      "con resultados agrupados por tema."),
    p("&nbsp;&nbsp;<b>Modo ThematicPage</b> (con categoriaFilter): barra de busqueda + lista flat "
      "filtrada por categoria (comportamiento legacy)."),
    p("Chips de series seleccionadas al pie. Usa nombre_corto ?? nombre en todos los labels."),
    sp(4),
    p("<b>Otros archivos modificados en este paso:</b>"),
    p("&nbsp;&nbsp;- frontend/src/types/index.ts: Serie extendida con 5 campos nuevos"),
    p("&nbsp;&nbsp;- frontend/src/services/api.ts: getSeries admite params tema y es_favorita"),
    p("&nbsp;&nbsp;- backend/models.py: SerieOut con 5 campos opcionales"),
    p("&nbsp;&nbsp;- backend/routers/series.py: filtros tema/es_favorita + endpoint /series/temas"),
    p("&nbsp;&nbsp;- frontend/src/components/GraficoModal.tsx: usa nombre_corto ?? nombre"),
]

# Paso 4
story += [hr(), h2("Paso 4 — Home con 6 graficos por defecto")]
story += [
    p("<b>Archivo nuevo:</b> frontend/src/lib/defaultGraficos.ts"),
    p("Funcion buildDefaultGraficos() que fetcha series con es_favorita=true y construye "
      "6 GraficoConfig buscando por nombre_corto:"),
    sp(4),
]
tabla_graficos = [
    ["G1", "Tipo de cambio", "TC Oficial + Dolar libre (venta)", "2A / nivel / completo"],
    ["G2", "Reservas internacionales", "Reservas brutas + netas", "3A / nivel / mitad"],
    ["G3", "Base monetaria var. i.a.", "Base monetaria", "3A / var_ia / mitad"],
    ["G4", "Tasa BADLAR", "Tasa BADLAR privada", "2A / nivel / mitad"],
    ["G5", "Prestamos sector priv. real", "Credito sector privado", "3A / var_ia / mitad"],
    ["G6", "Irregularidad de cartera", "Irregularidad (indicador)", "5A / nivel / mitad"],
]
t = Table([["", "Titulo", "Series", "Config"]] + tabla_graficos, colWidths=[1*cm, 4*cm, 5.5*cm, 5.5*cm])
t.setStyle(TableStyle([
    ("BACKGROUND",  (0,0), (-1,0), BRAND),
    ("TEXTCOLOR",   (0,0), (-1,0), colors.white),
    ("FONTNAME",    (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE",    (0,0), (-1,-1), 8.5),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white, colors.HexColor("#f8fafc")]),
    ("GRID",        (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
    ("TOPPADDING",  (0,0), (-1,-1), 5),
    ("BOTTOMPADDING",(0,0), (-1,-1), 5),
    ("LEFTPADDING", (0,0), (-1,-1), 6),
]))
story += [t, sp(8)]
story += [
    p("Los graficos se cargan automaticamente la primera vez (flag localStorage 'macro_argentina_defaults_loaded'). "
      "Boton 'Restaurar por defecto' siempre visible en el header."),
    p("<b>Archivos modificados:</b> frontend/src/pages/Home.tsx | frontend/src/hooks/useInformes.ts "
      "(nuevo: replaceGraficos)"),
]

# Paso 5
story += [hr(), h2("Paso 5 — CLAUDE.md actualizado")]
story += [
    p("Se agregaron las Reglas 5 a 8 al archivo CLAUDE.md:"),
    p("&nbsp;&nbsp;<b>Regla 5:</b> Siempre usar nombre_corto (fallback a nombre) en todos los labels visibles."),
    p("&nbsp;&nbsp;<b>Regla 6:</b> Navegacion por 6 temas en todos los contextos."),
    p("&nbsp;&nbsp;<b>Regla 7:</b> Badge 'Dest.' para es_favorita=true, orden por orden_display."),
    p("&nbsp;&nbsp;<b>Regla 8:</b> 6 graficos por defecto en la home, boton 'Restaurar por defecto'."),
]

# ══════════════════════════════════════════════════════════════════════════
story += [sp(16), h1("SESION 2 — Bugs y mejoras (feedback_asesor_claude_code.pdf)")]

# Bug 3
story += [hr(), h2("Item 1 (URGENTE) — Bug #3: Ventana de tiempo se recalculaba con datos de la API")]
story += [
    p("<b>Problema:</b> Cuando la API del BCRA extendia una serie mas alla de la fecha maxima del "
      "Excel, la ventana de tiempo (ej. '3A') se recalculaba desde el nuevo ultimo dato, "
      "desplazando el grafico hacia adelante y rompiendo la comparabilidad entre series."),
    p("<b>Solucion:</b> Anchor date almacenada en useRef, seteada una sola vez al primer fetch, "
      "nunca sobreescrita. Se pasa explicitamente a filterByRango() como tercer parametro opcional."),
    p("<b>Archivos modificados:</b>"),
    p("&nbsp;&nbsp;- frontend/src/pages/ThematicPage.tsx: anchorDates ref + filterByRango con anchor"),
    p("&nbsp;&nbsp;- frontend/src/components/GraficoCard.tsx: mismo patron, handleRemove limpia el anchor"),
    code("const anchorDates = useRef<Record<string, string>>({})\n"
         "// Setear una sola vez — nunca sobreescribir:\n"
         "if (maxDate && !anchorDates.current[s.id]) {\n"
         "  anchorDates.current[s.id] = maxDate\n"
         "}"),
]

# Bug 1
story += [hr(), h2("Item 2 (URGENTE) — Bug #1: Pico anomalo en reservas en el punto de fusion")]
story += [
    p("<b>Problema:</b> Al unir datos del Excel (Supabase) con datos de la API del BCRA, "
      "se sospecha un pico artificial por diferencia de escala (ej. millones vs miles)."),
    p("<b>Solucion implementada:</b> Logging diagnostico en backend/services/fusion.py:"),
    p("&nbsp;&nbsp;- Imprime los ultimos 5 valores de Supabase y primeros 5 de la API en el punto de union."),
    p("&nbsp;&nbsp;- Si el ratio entre el ultimo valor Supabase y el primero de la API es > 10x o < 0.1x, "
      "registra un ERROR con el ratio y la unidad."),
    p("El fix definitivo depende de confirmar via logs si hay mismatch de escala real."),
]

# Bug 2
story += [hr(), h2("Item 3 (ALTA) — Bug #2: Unidades faltantes en eje Y")]
story += [
    p("<b>Problema:</b> Los graficos no mostraban la unidad de medida en el eje Y."),
    p("<b>Solucion en frontend/src/components/ChartPanel.tsx:</b>"),
    p("&nbsp;&nbsp;- Se auto-detectan las unidades de las series (campo unidad)."),
    p("&nbsp;&nbsp;- Una sola unidad: se muestra como caption de texto sobre el grafico."),
    p("&nbsp;&nbsp;- Dos unidades (dual axis): etiqueta rotada en cada eje Y."),
    p("&nbsp;&nbsp;- Props labelEjeIzq y labelEjeDer para override manual desde GraficoConfig."),
    p("&nbsp;&nbsp;- fmtUnidad() capitaliza la primera letra para display."),
]

# Item 4
story += [hr(), h2("Item 4 (ALTA) — Nombres cortos en series de Tipos de Cambio")]
story += [
    p("Se ejecutaron UPDATEs en Supabase para asignar nombre_corto a 13 series de TC:"),
    p("&nbsp;&nbsp;TC Oficial (es_favorita=true) | TC Oficial (compra) | Dolar libre (venta/compra, es_favorita=true) | "
      "Dolar MEP (venta/compra) | Dolar CCL (venta/compra) | Dolar Fin. Exp/Imp (venta/compra) | "
      "TC de Referencia (es_favorita=true) | TC Unico (historico) | USD (venta)"),
]

# Item 5
story += [hr(), h2("Item 5 (ALTA) — Ajuste de graficos por defecto")]
story += [
    p("Cambios en frontend/src/lib/defaultGraficos.ts:"),
    p("&nbsp;&nbsp;- G1: se agrega Dolar libre (venta) como segunda serie junto a TC Oficial."),
    p("&nbsp;&nbsp;- G4: rango cambiado de 3A a 2A."),
    p("&nbsp;&nbsp;- G5: transformacion cambiada de nivel a var_ia, rango de 5A a 3A (var. i.a. real)."),
]

# Item 6
story += [hr(), h2("Item 6 (ALTA) — Rango temporal por defecto")]
story += [
    p("frontend/src/pages/ThematicPage.tsx: rango inicial cambiado de '5A' a '3A'."),
    p("Los 6 graficos de defaultGraficos.ts ya tienen rangos apropiados por serie (2A, 3A, 5A)."),
]

# Item 7
story += [hr(), h2("Item 7 (MEDIA) — Panel de informacion al seleccionar serie")]
story += [
    p("Nuevo componente InfoPanel en frontend/src/components/SeriesSelector.tsx."),
    p("Aparece al hacer hover sobre cualquier serie en las tres vistas del selector "
      "(lista de tema, resultados de busqueda, modo ThematicPage)."),
    p("Muestra: nombre tecnico completo | descripcion | fuente | frecuencia | unidad | "
      "nota_tecnica (cuando disponible)."),
    p("Refactor: modo categoriaFilter extraido a componente CategoriaListView independiente "
      "para poder manejar el estado de hover de forma limpia."),
    p("Serie extendida con campo nota_tecnica: string | null en types/index.ts y models.py."),
]

# Item 8
story += [hr(), h2("Item 8 (MEDIA) — Notas tecnicas en Supabase")]
story += [
    p("<b>SQL:</b> ALTER TABLE series ADD COLUMN IF NOT EXISTS nota_tecnica TEXT;"),
    p("<b>Archivo nuevo:</b> backend/ingestion/populate_notas.py"),
    p("Script que carga notas tecnicas para 11 series clave (9/11 exitosas; CER y UVA pendientes "
      "de identificar su nombre exacto en la BD):"),
    sp(4),
]
notas_rows = [
    ["TC Oficial", "Tipo de cambio de referencia BCRA (Com. A 3500), mercado mayorista."],
    ["Dolar libre (venta)", "Cotizacion informal (blue). No oficial. Indicador de presion cambiaria."],
    ["Reservas brutas", "Stock total activos externos BCRA: oro, divisas, DEGs, swap China."],
    ["Reservas netas", "Estimacion libre disponibilidad: brutas menos encajes, swap y otros pasivos."],
    ["Base monetaria", "Pasivo monetario BCRA: circulacion + cuentas corrientes entidades en BCRA."],
    ["Tasa BADLAR privada", "Tasa promedio depositos >$1M a 30-35 dias en bancos privados."],
    ["Credito sector privado", "Prestamos totales sistema financiero al sector privado no financiero."],
    ["Irregularidad (indicador)", "% cartera en situacion irregular (categorias 3-6 BCRA)."],
    ["TC de Referencia", "Promedio ponderado operaciones mercado mayorista (Com. A 3500)."],
]
t2 = Table([["Serie", "Nota tecnica (resumen)"]] + notas_rows, colWidths=[4.5*cm, 11.5*cm])
t2.setStyle(TableStyle([
    ("BACKGROUND",  (0,0), (-1,0), BRAND),
    ("TEXTCOLOR",   (0,0), (-1,0), colors.white),
    ("FONTNAME",    (0,0), (-1,0), "Helvetica-Bold"),
    ("FONTSIZE",    (0,0), (-1,-1), 8.5),
    ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white, colors.HexColor("#f8fafc")]),
    ("GRID",        (0,0), (-1,-1), 0.5, colors.HexColor("#e2e8f0")),
    ("TOPPADDING",  (0,0), (-1,-1), 5),
    ("BOTTOMPADDING",(0,0), (-1,-1), 5),
    ("LEFTPADDING", (0,0), (-1,-1), 6),
    ("VALIGN",      (0,0), (-1,-1), "TOP"),
]))
story += [t2, sp(8)]

# Item 9
story += [hr(), h2("Item 9 (BAJA) — Busqueda global")]
story += [
    p("Ya implementada en el nuevo SeriesSelector (Sesion 1). La busqueda cubre todos los temas, "
      "busca en nombre_corto, nombre tecnico y descripcion, agrupa resultados por tema."),
]

# ══════════════════════════════════════════════════════════════════════════
story += [sp(16), h1("Resumen de archivos modificados / creados")]
story += [
    tabla_archivos([
        ["backend/models.py", "MODIFICADO"],
        ["backend/routers/series.py", "MODIFICADO"],
        ["backend/services/fusion.py", "MODIFICADO"],
        ["backend/ingestion/populate_metadata.py", "CREADO"],
        ["backend/ingestion/populate_notas.py", "CREADO"],
        ["frontend/src/types/index.ts", "MODIFICADO"],
        ["frontend/src/services/api.ts", "MODIFICADO"],
        ["frontend/src/components/SeriesSelector.tsx", "REESCRITO"],
        ["frontend/src/components/ChartPanel.tsx", "MODIFICADO"],
        ["frontend/src/components/GraficoCard.tsx", "MODIFICADO"],
        ["frontend/src/components/GraficoModal.tsx", "MODIFICADO"],
        ["frontend/src/pages/Home.tsx", "MODIFICADO"],
        ["frontend/src/pages/ThematicPage.tsx", "MODIFICADO"],
        ["frontend/src/hooks/useInformes.ts", "MODIFICADO"],
        ["frontend/src/lib/defaultGraficos.ts", "CREADO"],
        ["CLAUDE.md", "MODIFICADO"],
    ]),
    sp(12),
]

# ══════════════════════════════════════════════════════════════════════════
story += [h1("Pendientes")]
story += [
    p("&nbsp;&nbsp;- <b>Bug #1 definitivo:</b> revisar logs de fusion.py para confirmar si hay "
      "mismatch de escala en reservas y aplicar correccion."),
    p("&nbsp;&nbsp;- <b>CER y UVA:</b> identificar nombre exacto en Supabase y cargar nota_tecnica."),
    p("&nbsp;&nbsp;- <b>Reservas netas reales:</b> identificar la serie correcta de reservas netas "
      "(la actual 'Posicion neta de pases' no es la correcta)."),
]

doc.build(story)
print(f"PDF generado: {OUTPUT}")
