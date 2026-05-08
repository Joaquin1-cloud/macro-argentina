import { useEffect, useState, useRef } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Pencil, Trash2, Download } from 'lucide-react'
import type { DataPoint, GraficoConfig } from '../types'
import { getDatos } from '../services/api'
import ChartPanel from './ChartPanel'

/**
 * Filters a sorted DataPoint[] to the last N years.
 * The anchor is passed explicitly and never recomputed from live data (Bug #3 fix).
 */
function filterByRango(datos: DataPoint[], rango: string, anchor?: string): DataPoint[] {
  const YEARS: Record<string, number> = { '1A': 1, '3A': 3, '5A': 5, '10A': 10 }
  if (rango === 'MAX' || datos.length === 0) return datos
  const years = YEARS[rango]
  if (!years) return datos
  const lastDate = anchor ?? datos[datos.length - 1].fecha
  const [ly, lm, ld] = lastDate.split('-').map(Number)
  const cutoff = `${ly - years}-${String(lm).padStart(2, '0')}-${String(ld).padStart(2, '0')}`
  return datos.filter(pt => pt.fecha >= cutoff)
}

interface Props {
  config: GraficoConfig
  onEdit: () => void
  onDelete: () => void
}

export default function GraficoCard({ config, onEdit, onDelete }: Props) {
  const [seriesData, setSeriesData] = useState<Record<string, DataPoint[]>>({})
  const [loading, setLoading] = useState(true)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const confirmRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Anchor dates set once on first load — never overwritten (Bug #3 fix). */
  const anchorDates = useRef<Record<string, string>>({})

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: config.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    // For custom rango, respect the explicit date bounds set by the user.
    // For all standard rangos (1A/3A/5A/10A/MAX), always fetch the full series
    // so that filterByRango can anchor correctly to the series' own last datum.
    const fechaDesde = config.rango === 'custom' ? (config.fechaCustomDesde || undefined) : undefined
    const fechaHasta = config.rango === 'custom' ? (config.fechaCustomHasta || undefined) : undefined

    Promise.all(
      config.series.map(s =>
        getDatos(s.id, { fecha_desde: fechaDesde, fecha_hasta: fechaHasta })
          .then(res => {
            const maxDate = res.datos.at(-1)?.fecha ?? ''
            // Set anchor once — never overwrite (Bug #3 fix)
            if (maxDate && !anchorDates.current[s.id]) {
              anchorDates.current[s.id] = maxDate
            }
            console.log(`[GraficoCard] ${s.nombre_corto ?? s.nombre} — anchor: ${anchorDates.current[s.id]}`)
            return { id: s.id, datos: res.datos }
          })
          .catch(() => ({ id: s.id, datos: [] as DataPoint[] }))
      )
    ).then(results => {
      if (cancelled) return
      const map: Record<string, DataPoint[]> = {}
      for (const r of results) map[r.id] = r.datos
      setSeriesData(map)
      setLoading(false)
    })

    return () => { cancelled = true }
  }, [config.id, config.series, config.fechaCustomDesde, config.fechaCustomHasta])

  const chartSeries = config.series.map(s => ({
    id: s.id,
    nombre: s.nombre_corto ?? s.nombre,
    unidad: s.unidad,
    datos: config.rango === 'custom'
      ? (seriesData[s.id] ?? [])
      : filterByRango(seriesData[s.id] ?? [], config.rango, anchorDates.current[s.id]),
  }))

  function handleDeleteClick() {
    if (confirmingDelete) {
      if (confirmRef.current) clearTimeout(confirmRef.current)
      onDelete()
    } else {
      setConfirmingDelete(true)
      confirmRef.current = setTimeout(() => setConfirmingDelete(false), 3000)
    }
  }

  function handleExportCSV() {
    const serieLabel = (s: (typeof config.series)[0]) => s.nombre_corto ?? s.nombre
    const headers = ['fecha', ...config.series.map(serieLabel)].join(',')
    const dateMap = new Map<string, Record<string, number | null>>()
    for (const s of config.series) {
      const filtered = config.rango === 'custom'
        ? (seriesData[s.id] ?? [])
        : filterByRango(seriesData[s.id] ?? [], config.rango, anchorDates.current[s.id])
      for (const pt of filtered) {
        if (!dateMap.has(pt.fecha)) dateMap.set(pt.fecha, {})
        dateMap.get(pt.fecha)![serieLabel(s)] = pt.valor ?? null
      }
    }
    const rows = Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, vals]) =>
        [fecha, ...config.series.map(s => vals[serieLabel(s)] ?? '')].join(',')
      )
    const csv = [headers, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${config.titulo || 'datos'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 ${
        config.anchura === 'completo' ? 'col-span-2' : 'col-span-1'
      }`}
    >
      {/* Header: drag handle | title | action buttons — never overlaps the chart */}
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 min-h-[2.25rem]">
        <div
          {...attributes}
          {...listeners}
          className="shrink-0 cursor-grab active:cursor-grabbing text-gray-300 dark:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <GripVertical size={16} />
        </div>

        <p className="flex-1 min-w-0 text-sm font-semibold text-gray-700 dark:text-gray-300 truncate">
          {config.titulo ?? ''}
        </p>

        <div className="shrink-0 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onEdit}
            title="Editar"
            className="p-1.5 rounded-md text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <Pencil size={14} />
          </button>
          <button
            onClick={handleDeleteClick}
            title={confirmingDelete ? 'Clic para confirmar' : 'Eliminar'}
            className={`p-1.5 rounded-md transition-colors ${
              confirmingDelete
                ? 'bg-red-500 text-white'
                : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-red-500'
            }`}
          >
            <Trash2 size={14} />
          </button>
          <button
            onClick={handleExportCSV}
            title="Exportar CSV"
            className="p-1.5 rounded-md text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <Download size={14} />
          </button>
        </div>
      </div>

      {/* Banner nominal/real */}
      {!config.nominal && (
        <div className="mx-4 mb-2 px-3 py-1 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-700 dark:text-amber-300">
          Los valores están deflactados por IPC del INDEC
        </div>
      )}

      {/* Chart — in its own padded area, buttons above never overlap here */}
      <div className="px-4 pb-4">
        {loading ? (
          <div className="h-64 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />
        ) : (
          <ChartPanel
            series={chartSeries}
            transformacion={config.transformacion}
            tipoGrafico={config.tipoGrafico}
            labelEjeIzq={config.tituloEjeIzq || undefined}
            labelEjeDer={config.tituloEjeDer || undefined}
          />
        )}
      </div>
    </div>
  )
}
