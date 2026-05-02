import { useEffect, useState, useRef } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Pencil, Trash2, Download } from 'lucide-react'
import { subYears, format } from 'date-fns'
import type { DataPoint, GraficoConfig } from '../types'
import { getDatos } from '../services/api'
import ChartPanel from './ChartPanel'

const RANGO_TO_YEARS: Record<string, number | null> = {
  '1A': 1, '3A': 3, '5A': 5, '10A': 10, 'MAX': null,
}

function dateFromRango(rango: string): string | undefined {
  const years = RANGO_TO_YEARS[rango]
  if (years === null) return undefined
  return format(subYears(new Date(), years), 'yyyy-MM-dd')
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

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: config.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const fechaDesde = config.rango === 'custom'
      ? config.fechaCustomDesde || undefined
      : dateFromRango(config.rango)
    const fechaHasta = config.rango === 'custom'
      ? config.fechaCustomHasta || undefined
      : undefined

    Promise.all(
      config.series.map(s =>
        getDatos(s.id, { fecha_desde: fechaDesde, fecha_hasta: fechaHasta })
          .then(res => ({ id: s.id, datos: res.datos }))
          .catch(() => ({ id: s.id, datos: [] }))
      )
    ).then(results => {
      if (cancelled) return
      const map: Record<string, DataPoint[]> = {}
      for (const r of results) map[r.id] = r.datos
      setSeriesData(map)
      setLoading(false)
    })

    return () => { cancelled = true }
  }, [config.id, config.series, config.rango, config.fechaCustomDesde, config.fechaCustomHasta])

  const chartSeries = config.series.map(s => ({
    id: s.id,
    nombre: s.nombre,
    unidad: s.unidad,
    datos: seriesData[s.id] ?? [],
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
    const headers = ['fecha', ...config.series.map(s => s.nombre)].join(',')
    const dateMap = new Map<string, Record<string, number | null>>()
    for (const s of config.series) {
      for (const pt of seriesData[s.id] ?? []) {
        if (!dateMap.has(pt.fecha)) dateMap.set(pt.fecha, {})
        dateMap.get(pt.fecha)![s.nombre] = pt.valor ?? null
      }
    }
    const rows = Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, vals]) =>
        [fecha, ...config.series.map(s => vals[s.nombre] ?? '')].join(',')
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
      className={`group relative bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 ${
        config.anchura === 'completo' ? 'col-span-2' : 'col-span-1'
      }`}
    >
      {/* Drag handle */}
      <div
        {...attributes}
        {...listeners}
        className="absolute top-3 left-3 cursor-grab active:cursor-grabbing text-gray-300 dark:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <GripVertical size={16} />
      </div>

      {/* Actions */}
      <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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

      {/* Título */}
      {config.titulo && (
        <p className="pl-5 pr-20 mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300 truncate">
          {config.titulo}
        </p>
      )}

      {/* Banner nominal/real */}
      {!config.nominal && (
        <div className="mb-2 px-3 py-1 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-700 dark:text-amber-300">
          Los valores están deflactados por IPC del INDEC
        </div>
      )}

      {/* Chart */}
      {loading ? (
        <div className="h-64 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse" />
      ) : (
        <ChartPanel
          series={chartSeries}
          transformacion={config.transformacion}
          tipoGrafico={config.tipoGrafico}
        />
      )}
    </div>
  )
}
