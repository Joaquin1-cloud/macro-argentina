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

### Regla 3 — Eje X en gráficos con series de distinto rango temporal
Cuando se superponen series con distinto rango temporal en un mismo gráfico:
- El **eje X siempre se extiende hasta la fecha más reciente disponible entre todas las series graficadas**.
- Cada serie se dibuja **únicamente hasta donde llegan sus datos** y después no se grafica nada.
- **No se extrapola ni se rellena con ceros** más allá del último dato real de cada serie.
- El eje X **nunca debe cortarse** en la fecha donde termina la serie más corta.

Ejemplo: si Reservas Internacionales llega a hoy y Plazos Fijos llega a diciembre 2025, el eje X llega a hoy, Reservas se grafica completa, y la línea de Plazos Fijos termina en diciembre 2025 sin continuar.


### Regla 4 — Constructor de informes (Home)

El tab de Inicio es un constructor de informes personalizado. Reglas permanentes:

**Gestión de informes:**
- El usuario puede tener múltiples informes guardados en localStorage bajo la key `macro_argentina_informes`
- Cada informe tiene nombre, y el usuario puede crear, renombrar y eliminar informes
- El informe activo se persiste automáticamente ante cualquier cambio

**Layout:**
- Grilla de 2 columnas con drag & drop usando `dnd-kit`
- Cada gráfico ocupa ancho completo o mitad según configuración
- Handle de 6 puntos en esquina superior izquierda para arrastrar
- Botones de editar, eliminar y exportar CSV en esquina superior derecha, nunca superpuestos al gráfico
- Si el informe está vacío mostrar pantalla con botón central "Agregar primer gráfico"

**Modal de configuración — 3 pasos:**
- Paso 1: elegir series (selector categoría → subcategoría → serie) + título opcional. Aviso si se agregan más de 4 series
- Paso 2: configurar ejes (color por serie, asignación eje izquierdo/derecho, título de ejes). Si todas las series tienen la misma unidad, el selector de eje derecho se desactiva
- Paso 3: tipo de gráfico (línea/barras/barras apiladas con íconos), rango temporal, transformación, nominal/real, tamaño en grilla
- Preview en tiempo real en la mitad derecha del modal en todos los pasos
- Navegación hacia atrás sin perder configuración
- Botón "Confirmar" activo solo con al menos una serie seleccionada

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

- Fechas clave para anotaciones (cambio de gobierno, devaluaciones, cepos)
- Mapeo de `api_id_excel` → `id_api` (BCRA) para series en tiempo real
- Sistema de actualización manual del Excel cuando la API no cubra la serie

---

## Reglas adicionales — Mayo 2026

### Regla 5 — Labels visibles al usuario
El frontend siempre usa `nombre_corto` (con fallback a `nombre`) para todos los labels visibles al usuario: selector de series, chips de seleccionadas, leyenda del gráfico, tooltip, tabla de valores numéricos, tarjetas KPI. El campo `nombre` (nombre técnico largo del Excel) es solo para uso interno y búsqueda.

### Regla 6 — Navegación por temas
Las series se agrupan por `tema` en todos los contextos de navegación: selector de series (cards), búsqueda global y vista de inicio. Los seis temas son: *Tipo de cambio y reservas*, *Política monetaria*, *Tasas de interés*, *Depósitos y crédito*, *Precios y salarios*, *Sector externo*. En el selector, la agrupación por número de cuadro (8.1, 8.2…) está reemplazada por estos temas.

### Regla 7 — Series favoritas
Las series con `es_favorita = true` tienen badge "★ Dest." en el selector y se ordenan primero dentro de su tema (campo `orden_display`). Las ~15 series favoritas son el conjunto curado que guía al usuario nuevo y se usan para construir la vista de inicio por defecto.

### Regla 8 — Vista de inicio por defecto
La home tiene 6 gráficos preconfigurados como estado inicial en localStorage (key `macro_argentina_informes`). Se cargan automáticamente la primera vez que el usuario abre la app (flag `macro_argentina_defaults_loaded`). El usuario puede modificar, eliminar y reordenar cualquier gráfico. El botón **"Restaurar por defecto"** siempre está visible en el header y reconstruye los 6 gráficos fetcheando `GET /series?es_favorita=true`. La lógica de construcción vive en `frontend/src/lib/defaultGraficos.ts`.
