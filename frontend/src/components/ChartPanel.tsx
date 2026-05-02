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

function buildChartData(allSeries: Array<{ id: string; transformed: DataPoint[] }>) {
  const dateMap = new Map<string, Record<string, number | null>>()
  for (const s of allSeries) {
    for (const pt of s.transformed) {
      if (!dateMap.has(pt.fecha)) dateMap.set(pt.fecha, {})
      dateMap.get(pt.fecha)![s.id] = pt.valor ?? null
    }
  }
  return Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fecha, vals]) => ({ fecha, ...vals }))
}

// Defined outside the component so it's never recreated on render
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

export default function ChartPanel({ series, transformacion, tipoGrafico, base100fecha }: Props) {
  // applyTransformacion is a plain function — safe to call inside useMemo/map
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
  const units    = [...new Set(series.map(s => s.unidad ?? 'N/D'))]
  const dualAxis = units.length > 1

  const commonProps = {
    data:   chartData,
    margin: { top: 8, right: dualAxis ? 70 : 20, left: 10, bottom: 0 },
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
        label={dualAxis ? { value: units[0], angle: -90, position: 'insideLeft', offset: 10, style: { fontSize: 10 } } : undefined}
      />
      {dualAxis && (
        <YAxis
          yAxisId="right"
          orientation="right"
          tickFormatter={v => fmtVal(v)}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={72}
          label={{ value: units[1], angle: 90, position: 'insideRight', offset: 10, style: { fontSize: 10 } }}
        />
      )}
      <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.15)" />
      <Tooltip content={<CustomTooltip />} />
      <Legend wrapperStyle={{ fontSize: 12 }} />
    </>
  )

  return (
    <div className="w-full">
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
                  connectNulls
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
