# Macro Argentina Dashboard — Contexto para Claude

## Reglas permanentes del proyecto

> Estas reglas aplican siempre, en cualquier sesión, sin excepción.

### Regla 1 — Fusión de fuentes (planificación §3.3)

Para cada serie usada en el dashboard, la fusión de fuentes **debe completarse antes de cualquier transformación**. El orden de precedencia es:

1. **Supabase** (datos del Excel) tiene precedencia para todas las fechas que cubre.
2. **API del BCRA** extiende la serie hacia adelante desde donde Supabase termina, **únicamente si la serie tiene un ID de API asignado en el catálogo** (campo `id_api` no nulo).
3. En caso de solapamiento en la misma fecha: **Supabase es la fuente de verdad**.

Las series sin `id_api` (como depósitos a plazo por tramo, M1, M3 y sus versiones privadas) terminan donde termina Supabase. El sistema **no debe intentar consultar la API para esas series**.

Ningún cálculo (variación i.a., base 100, deflactado real) se aplica sobre datos parciales o mezclados. La fusión siempre va primero.

### Regla 2 — Valores negativos en rojo
En todos los gráficos y componentes visuales, **cualquier valor numérico negativo debe mostrarse en rojo** (`text-red-500` / `#ef4444` o equivalente). Esto aplica a:
- Etiquetas y ticks de ejes
- Tooltips
- Tablas de valores numéricos
- Tarjetas KPI (valor actual y variación i.a.)
- Cualquier otro lugar donde se muestre un número

---

## Qué es este proyecto

Dashboard público de datos macroeconómicos de Argentina.  
Series históricas desde enero 2003 hasta la actualidad.  
Orientado a analistas y economistas (futura versión para público general).

## Stack tecnológico

| Capa       | Tecnología          | Deploy    |
|------------|---------------------|-----------|
| Frontend   | React + TypeScript (Vite) | Vercel |
| Backend    | FastAPI (Python)    | Railway   |
| Base de datos | Supabase (PostgreSQL) | Supabase |
| Charts     | Recharts            | —         |
| Estilos    | Tailwind CSS v3     | —         |

## Estructura del repositorio

```
D:\proyecto\
├── CLAUDE.md                     ← este archivo
├── schema.sql                    ← SQL para Supabase (correr una sola vez)
├── backend/
│   ├── main.py                   ← FastAPI app (entry point)
│   ├── database.py               ← Supabase client + Settings
│   ├── models.py                 ← Pydantic models
│   ├── .env                      ← (crear desde .env.example, no commitear)
│   ├── requirements.txt
│   ├── railway.toml              ← deploy config
│   ├── routers/
│   │   ├── series.py             ← GET /series, /series/categorias, /series/{id}
│   │   └── datos.py              ← GET /datos/{id}, /datos/multi/batch, /datos/kpis/home
│   ├── services/
│   │   ├── bcra_api.py           ← cliente API pública del BCRA
│   │   ├── fusion.py             ← fusión histórico (Supabase) + API en tiempo real
│   │   └── updater.py            ← APScheduler: actualiza datos BCRA cada 4h
│   └── ingestion/
│       ├── excel_parser.py       ← parsea apendice8.xlsx → series + datos
│       └── load_to_supabase.py   ← script de ingesta (correr una sola vez)
├── frontend/
│   ├── src/
│   │   ├── App.tsx               ← Router principal (4 rutas)
│   │   ├── types/index.ts        ← tipos TypeScript
│   │   ├── services/api.ts       ← axios calls al backend
│   │   ├── hooks/
│   │   │   ├── useDarkMode.ts
│   │   │   └── useTransformacion.ts   ← nivel, var_ia, var_mensual, base100
│   │   ├── components/
│   │   │   ├── Navbar.tsx
│   │   │   ├── KPICard.tsx
│   │   │   ├── ChartPanel.tsx    ← Recharts, dual Y axis, export CSV
│   │   │   ├── ChartControls.tsx ← transformación, tipo gráfico, rango, nominal/real
│   │   │   ├── SeriesSelector.tsx
│   │   │   └── DataTable.tsx
│   │   └── pages/
│   │       ├── Home.tsx          ← KPIs + quick links
│   │       └── ThematicPage.tsx  ← página genérica reutilizada x4 rutas
│   └── .env.local                ← VITE_API_URL=http://localhost:8000
└── DATOS PROYECTO/
    ├── ECONOMIA.GOB/
    │   └── DINERO Y BANCOS+/
    │       └── apendice8.xlsx    ← FUENTE PRINCIPAL: 14 hojas del BCRA
    ├── BANCO CENTRAL/            ← datos complementarios (xlsx, APIs)
    └── DATOS.GOB/                ← datos INDEC y Tesoro
```

## Datos — fuentes y estructura

### Fuente principal: `apendice8.xlsx`

14 hojas temáticas del BCRA, datos desde 1996/2003 según la hoja:

| Hoja | Contenido | Frecuencia |
|------|-----------|-----------|
| 8.1  | Tasas de interés | Mensual |
| 8.2  | Agregados monetarios (BM, M1/M2/M3, depósitos) | Mensual |
| 8.3  | Préstamos de entidades financieras | Mensual |
| 8.4  | Reservas internacionales y pasivos BCRA | Mensual |
| 8.5  | Exigencia de encajes | Mensual |
| 8.6  | CER, UVA y UVI | Diaria/Mensual |
| 8.7  | Series históricas | Mensual |
| 8.8  | Tipos de cambio históricos | Mensual |
| 8.9  | Balance BCRA | Mensual |
| 8.10 | LEBAC mercado secundario | Semanal |
| 8.11 | Factores de base monetaria | Mensual |
| 8.12 | Indicadores financieros | Mensual |
| 8.13 | Rentabilidad financiera | Mensual |
| 8.14 | Situación patrimonial | Mensual |

**Estructura de cada hoja:**
- Filas 1..N: títulos + encabezados multi-nivel (celdas combinadas)
- Fila N+1: IDs de API (patrón `XX.X_CODE_...`), columna 0 = tiempo (`_IT_`)
- Fila N+2+: datos (columna 0 = fecha, resto = valores numéricos)

### Fuente en tiempo real: API pública del BCRA
- Base: `https://api.bcra.gob.ar`
- Endpoint principal: `GET /estadisticas/v2.0/datosvariable/{id}/{desde}/{hasta}`
- Solo aplica a series que tengan `id_api` poblado en Supabase

### Regla de fusión histórico + API
1. Supabase (dato del Excel) tiene precedencia para fechas que cubre
2. La API BCRA completa hacia adelante desde donde Supabase termina
3. En solapamiento: Supabase gana

## Base de datos (Supabase)

Modelo largo (tidy data):

```sql
series (id, api_id_excel, id_api, nombre, categoria, subcategoria, unidad, frecuencia, fuente, activa)
datos  (serie_id FK, fecha, valor)  -- PK compuesta (serie_id, fecha)
```

## Pasos para correr el proyecto

### 1. Configurar Supabase
```
Ejecutar schema.sql en el SQL Editor de Supabase
```

### 2. Backend
```bash
cd backend
cp .env.example .env       # completar SUPABASE_URL y SUPABASE_SERVICE_KEY
pip install -r requirements.txt

# Ingestar el Excel (una sola vez)
python -m ingestion.load_to_supabase

# Correr la API
uvicorn main:app --reload
```

### 3. Frontend
```bash
cd frontend
cp .env.example .env.local  # ajustar VITE_API_URL si el backend no está en :8000
npm install
npm run dev
```

## Páginas del dashboard (MVP)

| Ruta | Página | Categoría de series |
|------|--------|---------------------|
| `/` | Home | KPIs + links |
| `/agregados` | Agregados Monetarios | "Agregados Monetarios" |
| `/tasas` | Tasas de Interés | "Tasas de Interés" |
| `/reservas` | Reservas | "Reservas Internacionales" |
| `/tipos-de-cambio` | Tipos de Cambio | "Tipos de Cambio" |

## Transformaciones disponibles (frontend, sin backend)

- `nivel` — valor nominal
- `var_ia` — variación interanual %: `(vt / vt-12m - 1) × 100`
- `var_mensual` — variación mensual %: `(vt / vt-1 - 1) × 100`
- `base100` — indexado: `(vt / v_fecha_base) × 100`

## Fases de desarrollo

- **Fase 1 (MVP — actual):** Excel → Supabase, FastAPI, 4 páginas temáticas
- **Fase 2:** Resto de secciones, anotaciones, exportación PNG
- **Fase 3:** Suavizadores, bandas desvío estándar, versión público general, SEO, mobile

## Decisiones pendientes

- Mapeo completo de series a secciones temáticas
- KPIs destacados para home (qué series mostrar)
- Fechas clave para anotaciones (cambio de gobierno, devaluaciones, cepos)
- Mapeo de `api_id_excel` → `id_api` (BCRA) para series en tiempo real
- Sistema de actualización manual del Excel cuando la API no cubra la serie
