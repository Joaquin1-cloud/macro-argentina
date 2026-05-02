/**
 * Generic thematic page — reused for Agregados, Tasas, Reservas, Tipos de Cambio.
 * Each page passes its categoria and default series.
 */

import { useState, useEffect } from 'react'
import { subYears, format } from 'date-fns'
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

const RANGO_TO_YEARS: Record<string, number | null> = {
  '1A': 1, '3A': 3, '5A': 5, '10A': 10, 'MAX': null,
}

function dateFromRango(rango: string): string | undefined {
  const years = RANGO_TO_YEARS[rango]
  if (years === null) return undefined
  return format(subYears(new Date(), years), 'yyyy-MM-dd')
}

export default function ThematicPage({ title, description, categoria }: Props) {
  const [selected, setSelected]       = useState<Serie[]>([])
  const [seriesData, setSeriesData]   = useState<Record<string, DataPoint[]>>({})
  const [transformacion, setTrans]    = useState<Transformacion>('nivel')
  const [tipoGrafico, setTipo]        = useState<TipoGrafico>('linea')
  const [nominal, setNominal]         = useState(true)
  const [rango, setRango]             = useState('5A')
  const [loading, setLoading]         = useState<Record<string, boolean>>({})

  // Fetch data when series or rango changes
  useEffect(() => {
    const fechaDesde = dateFromRango(rango)
    for (const s of selected) {
      if (seriesData[s.id] && rango !== 'MAX') continue  // already loaded (simplification)
      setLoading(l => ({ ...l, [s.id]: true }))
      getDatos(s.id, { fecha_desde: fechaDesde })
        .then(res => setSeriesData(prev => ({ ...prev, [s.id]: res.datos })))
        .catch(console.error)
        .finally(() => setLoading(l => ({ ...l, [s.id]: false })))
    }
  }, [selected, rango])

  const handleAdd = (s: Serie) => setSelected(prev => [...prev, s])
  const handleRemove = (id: string) => {
    setSelected(prev => prev.filter(s => s.id !== id))
    setSeriesData(prev => { const copy = { ...prev }; delete copy[id]; return copy })
  }

  const isLoading = Object.values(loading).some(Boolean)

  const chartSeries = selected.map(s => ({
    id:     s.id,
    nombre: s.nombre,
    unidad: s.unidad,
    datos:  seriesData[s.id] ?? [],
  }))

  const tableSeries = selected.map(s => ({
    nombre: s.nombre,
    datos:  seriesData[s.id] ?? [],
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

      {/* Controls */}
      <ChartControls
        transformacion={transformacion}
        onTransformacion={setTrans}
        tipoGrafico={tipoGrafico}
        onTipoGrafico={setTipo}
        nominal={nominal}
        onNominal={setNominal}
        rango={rango}
        onRango={r => { setRango(r); setSeriesData({}) }}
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
