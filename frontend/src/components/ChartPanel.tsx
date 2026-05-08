import { useMemo } from 'react'
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts'
import { Download } from 'lucide-react'
import type { DataPoint, Transformacion, TipoGrafico } from '../types'
import { applyTransformacion } from '../hooks/useTransformacion'

const COLORS = [
  '#0ea5e9', '#f59e0b', '#10b981', '#ef4444',
  '#8b5cf6', '#ec4899', '#14b8a6', '#f97316',
]

interface SeriesData {
  id: string
  nombre: string
  unidad?: string | null
  datos: DataPoint[]
}

interface Props {
  series: SeriesData[]
  transformacion: Transformacion
  tipoGrafico: TipoGrafico
  base100fecha?: string
  /** Override auto-detected unit for left Y axis (from GraficoConfig.tituloEjeIzq) */
  labelEjeIzq?: string
  /** Override auto-detected unit for right Y axis (from GraficoConfig.tituloEjeDer) */
  labelEjeDer?: string
}

function fmtDate(d: string): string {
  const [y, m] = d.split('-')
  return `${m}/${y.slice(2)}`
}

function fmtVal(v: number | null | undefined): string {
  if (v == null) return '—'
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`
  if (Math.abs(v) >= 1_000)     return `${(v / 1_000).toFixed(1)}K`
  return v.toLocaleString('es-AR', { maximumFractionDigits: 2 })
}

/** Capitalize first letter of a unit string for display. */
function fmtUnidad(u: string): string {
  if (!u) return ''
  return u.charAt(0).toUpperCase() + u.slice(1)
}

function buildChartData(allSeries: Array<{ id: string; transformed: DataPoint[] }>) {
  const allDates = new Set<string>()
  for (const s of allSeries) {
    for (const pt of s.transformed) allDates.add(pt.fecha)
  }

  const seriesLookup = new Map<string, Map<string, number | null>>()
  for (const s of allSeries) {
    const m = new Map<string, number | null>()
    for (const pt of s.transformed) m.set(pt.fecha, pt.valor ?? null)
    seriesLookup.set(s.id, m)
  }

  return Array.from(allDates)
    .sort()
    .map(fecha => {
      const row: Record<string, string | number | null> = { fecha }
      for (const s of allSeries) {
        const lookup = seriesLookup.get(s.id)
        row[s.id] = lookup?.has(fecha) ? (lookup.get(fecha) ?? null) : null
      }
      return row
    })
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-3 shadow-xl text-sm">
      <p className="font-semibold text-gray-700 dark:text-gray-300 mb-1">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-gray-600 dark:text-gray-400 truncate max-w-[200px]">{p.name}:</span>
          <span className={`font-mono font-medium ${p.value != null && p.value < 0 ? 'text-red-500' : ''}`}>
            {fmtVal(p.value)}
          </span>
        </div>
      ))}
    </div>
  )
}

export default function ChartPanel({
  series, transformacion, tipoGrafico, base100fecha,
  labelEjeIzq, labelEjeDer,
}: Props) {
  const allTransformed = useMemo(
    () =>
      series.map(s => ({
        ...s,
        transformed: applyTransformacion(s.datos, transformacion, base100fecha),
      })),
    [series, transformacion, base100fecha],
  )

  const chartData = useMemo(() => buildChartData(allTransformed), [allTransformed])

  // Dual Y axis when series have different units
  const units    = [...new Set(series.map(s => s.unidad ?? '').filter(Boolean))]
  const dualAxis = units.length > 1

  // Determine axis labels: prefer explicit override, fall back to auto-detected unit
  const autoLabelLeft  = units[0] ?? null
  const autoLabelRight = units[1] ?? null
  const finalLabelLeft  = labelEjeIzq || autoLabelLeft
  const finalLabelRight = labelEjeDer || autoLabelRight

  // Single unit: show as a caption below the chart (simpler than rotated axis label)
  const singleUnit = !dualAxis && finalLabelLeft ? fmtUnidad(finalLabelLeft) : null

  const yAxisLabelStyle = { fontSize: 10, fill: '#9ca3af' }

  const commonProps = {
    data:   chartData,
    margin: { top: 8, right: dualAxis ? 80 : 20, left: 10, bottom: 0 },
  }

  const axes = (
    <>
      <XAxis
        dataKey="fecha"
        tickFormatter={fmtDate}
        tick={{ fontSize: 11 }}
        tickLine={false}
        axisLine={false}
        minTickGap={40}
      />
      <YAxis
        yAxisId="left"
        tickFormatter={v => fmtVal(v)}
        tick={{ fontSize: 11 }}
        tickLine={false}
        axisLine={false}
        width={72}
        label={
          dualAxis && finalLabelLeft
            ? {
                value: fmtUnidad(finalLabelLeft),
                angle: -90,
                position: 'insideLeft',
                offset: 15,
                style: { ...yAxisLabelStyle, textAnchor: 'middle' },
              }
            : undefined
        }
      />
      {dualAxis && (
        <YAxis
          yAxisId="right"
          orientation="right"
          tickFormatter={v => fmtVal(v)}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={80}
          label={
            finalLabelRight
              ? {
                  value: fmtUnidad(finalLabelRight),
                  angle: 90,
                  position: 'insideRight',
                  offset: 15,
                  style: { ...yAxisLabelStyle, textAnchor: 'middle' },
                }
              : undefined
          }
        />
      )}
      <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
      <Tooltip content={<CustomTooltip />} />
      <Legend wrapperStyle={{ fontSize: 12 }} />
    </>
  )

  return (
    <div className="w-full">
      {/* Unit caption for single-axis charts */}
      {singleUnit && (
        <p className="text-xs text-gray-400 dark:text-gray-500 mb-1 pl-1">
          {singleUnit}
        </p>
      )}

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {tipoGrafico === 'barras' || tipoGrafico === 'barras_apiladas' ? (
            <BarChart {...commonProps}>
              {axes}
              {allTransformed.map((s, i) => (
                <Bar
                  key={s.id}
                  dataKey={s.id}
                  name={s.nombre}
                  fill={COLORS[i % COLORS.length]}
                  yAxisId={dualAxis && i > 0 ? 'right' : 'left'}
                  stackId={tipoGrafico === 'barras_apiladas' ? 'stack' : undefined}
                  radius={[2, 2, 0, 0]}
                />
              ))}
            </BarChart>
          ) : (
            <LineChart {...commonProps}>
              {axes}
              {allTransformed.map((s, i) => (
                <Line
                  key={s.id}
                  dataKey={s.id}
                  name={s.nombre}
                  stroke={COLORS[i % COLORS.length]}
                  yAxisId={dualAxis && i > 0 ? 'right' : 'left'}
                  dot={false}
                  strokeWidth={2}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="flex justify-end gap-2 mt-2">
        <ExportCSV series={allTransformed} />
      </div>
    </div>
  )
}

function ExportCSV({ series }: { series: Array<{ nombre: string; transformed: DataPoint[] }> }) {
  const handleExport = () => {
    const headers = ['fecha', ...series.map(s => s.nombre)].join(',')
    const dateMap = new Map<string, Record<string, number | null>>()
    for (const s of series) {
      for (const pt of s.transformed) {
        if (!dateMap.has(pt.fecha)) dateMap.set(pt.fecha, {})
        dateMap.get(pt.fecha)![s.nombre] = pt.valor ?? null
      }
    }
    const rows = Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([fecha, vals]) =>
        [fecha, ...series.map(s => vals[s.nombre] ?? '')].join(',')
      )
    const csv  = [headers, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = 'datos.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <button
      onClick={handleExport}
      className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
    >
      <Download size={14} />
      CSV
    </button>
  )
}
