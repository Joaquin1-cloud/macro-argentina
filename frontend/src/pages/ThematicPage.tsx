/**
 * Generic thematic page — reused for Agregados, Tasas, Reservas, Tipos de Cambio.
 * Each page passes its categoria and default series.
 */

import { useState, useEffect, useRef } from 'react'
import type { DataPoint, Serie, Transformacion, TipoGrafico } from '../types'
import { getDatos } from '../services/api'
import ChartControls from '../components/ChartControls'
import ChartPanel from '../components/ChartPanel'
import SeriesSelector from '../components/SeriesSelector'
import DataTable from '../components/DataTable'

interface Props {
  title: string
  description?: string
  categoria: string
}

/**
 * Filters a sorted DataPoint[] to the last N years.
 *
 * The anchor date (the "today" used for the cutoff) is passed explicitly and
 * NEVER recomputed from the current data. This prevents the window from
 * shifting when API data arrives and extends the series forward (Bug #3).
 *
 * If no anchor is provided (data not yet loaded), falls back to the series'
 * own last datum so the function is still usable during initial render.
 */
function filterByRango(datos: DataPoint[], rango: string, anchor?: string): DataPoint[] {
  const YEARS: Record<string, number> = { '1A': 1, '3A': 3, '5A': 5, '10A': 10 }
  if (rango === 'MAX' || datos.length === 0) return datos
  const years = YEARS[rango]
  if (!years) return datos

  // Use the stored anchor; fall back to last datum only if anchor not set yet
  const lastDate = anchor ?? datos[datos.length - 1].fecha
  const [ly, lm, ld] = lastDate.split('-').map(Number)
  const cutoff = `${ly - years}-${String(lm).padStart(2, '0')}-${String(ld).padStart(2, '0')}`
  return datos.filter(pt => pt.fecha >= cutoff)
}

export default function ThematicPage({ title, description, categoria }: Props) {
  const [selected, setSelected]       = useState<Serie[]>([])
  const [seriesData, setSeriesData]   = useState<Record<string, DataPoint[]>>({})
  const [transformacion, setTrans]    = useState<Transformacion>('nivel')
  const [tipoGrafico, setTipo]        = useState<TipoGrafico>('linea')
  const [nominal, setNominal]         = useState(true)
  const [rango, setRango]             = useState('3A')
  const [loading, setLoading]         = useState<Record<string, boolean>>({})

  /**
   * Anchor dates: keyed by serie ID, set ONCE when data first arrives.
   * Never overwritten — this is the fix for Bug #3b (re-anchoring on API data).
   */
  const anchorDates = useRef<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false

    for (const s of selected) {
      if (seriesData[s.id]) continue   // full data already cached
      setLoading(l => ({ ...l, [s.id]: true }))
      getDatos(s.id)
        .then(res => {
          if (cancelled) return
          const lastDate = res.datos.at(-1)?.fecha ?? ''
          // Set anchor once — never overwrite (Bug #3 fix)
          if (lastDate && !anchorDates.current[s.id]) {
            anchorDates.current[s.id] = lastDate
          }
          console.log(`[ThematicPage] ${s.nombre_corto ?? s.nombre} — anchor: ${anchorDates.current[s.id]}`)
          setSeriesData(prev => ({ ...prev, [s.id]: res.datos }))
        })
        .catch(err => { if (!cancelled) console.error(err) })
        .finally(() => { if (!cancelled) setLoading(l => ({ ...l, [s.id]: false })) })
    }

    return () => { cancelled = true }
  }, [selected])   // rango is NOT a dep — it doesn't change what we fetch

  const handleAdd = (s: Serie) => setSelected(prev => [...prev, s])
  const handleRemove = (id: string) => {
    setSelected(prev => prev.filter(s => s.id !== id))
    setSeriesData(prev => { const copy = { ...prev }; delete copy[id]; return copy })
    // Reset anchor so it's set fresh if the serie is re-added
    delete anchorDates.current[id]
  }

  const isLoading = Object.values(loading).some(Boolean)

  // Use stored anchors so the window never shifts when API data arrives
  const chartSeries = selected.map(s => ({
    id:     s.id,
    nombre: s.nombre_corto ?? s.nombre,
    unidad: s.unidad,
    datos:  filterByRango(seriesData[s.id] ?? [], rango, anchorDates.current[s.id]),
  }))

  const tableSeries = selected.map(s => ({
    nombre: s.nombre_corto ?? s.nombre,
    datos:  filterByRango(seriesData[s.id] ?? [], rango, anchorDates.current[s.id]),
  }))

  return (
    <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>
        )}
      </div>

      {/* Series selector */}
      <SeriesSelector
        selected={selected}
        onAdd={handleAdd}
        onRemove={handleRemove}
        categoriaFilter={categoria}
      />

      {/* Controls — changing rango only re-filters, never re-fetches */}
      <ChartControls
        transformacion={transformacion}
        onTransformacion={setTrans}
        tipoGrafico={tipoGrafico}
        onTipoGrafico={setTipo}
        nominal={nominal}
        onNominal={setNominal}
        rango={rango}
        onRango={setRango}
      />

      {/* Chart */}
      {selected.length === 0 ? (
        <div className="h-64 flex items-center justify-center rounded-xl border-2 border-dashed border-gray-200 dark:border-gray-800 text-gray-400">
          Seleccioná una o más series para visualizar
        </div>
      ) : isLoading ? (
        <div className="h-64 flex items-center justify-center text-gray-400 animate-pulse">
          Cargando datos…
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
          <ChartPanel
            series={chartSeries}
            transformacion={transformacion}
            tipoGrafico={tipoGrafico}
          />
        </div>
      )}

      {/* Table */}
      {tableSeries.some(s => s.datos.length > 0) && (
        <section>
          <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
            Valores numéricos
          </h2>
          <DataTable series={tableSeries} maxRows={60} />
        </section>
      )}
    </main>
  )
}
