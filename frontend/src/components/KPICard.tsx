import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import type { KPI } from '../types'

function fmt(val: number | null, unidad?: string | null): string {
  if (val == null) return '—'
  if (unidad?.toLowerCase().includes('%') || unidad?.toLowerCase().includes('porcentaje')) {
    return `${val.toFixed(2)}%`
  }
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`
  if (Math.abs(val) >= 1_000)     return `${(val / 1_000).toFixed(1)}K`
  return val.toLocaleString('es-AR', { maximumFractionDigits: 2 })
}

function fmtDate(d: string | null): string {
  if (!d) return ''
  const [y, m] = d.split('-')
  const months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']
  return `${months[parseInt(m) - 1]} ${y}`
}

interface Props {
  kpi: KPI
}

export default function KPICard({ kpi }: Props) {
  const ia = kpi.variacion_ia

  const trend =
    ia == null ? null :
    ia > 0     ? 'up' :
    ia < 0     ? 'down' : 'flat'

  const trendColor =
    trend === 'up'   ? 'text-green-500' :
    trend === 'down' ? 'text-red-500'   : 'text-gray-400'

  const TrendIcon =
    trend === 'up'   ? TrendingUp   :
    trend === 'down' ? TrendingDown : Minus

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 flex flex-col gap-2 hover:shadow-md transition-shadow">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide truncate">
        {kpi.nombre}
      </p>
      <p className={`text-2xl font-bold tabular-nums ${(kpi.valor_actual ?? 0) < 0 ? 'text-red-500' : 'text-gray-900 dark:text-white'}`}>
        {fmt(kpi.valor_actual, kpi.unidad)}
        {kpi.unidad && (
          <span className="ml-1 text-sm font-normal text-gray-500">{kpi.unidad}</span>
        )}
      </p>
      <div className="flex items-center justify-between mt-auto">
        {ia != null ? (
          <span className={`flex items-center gap-1 text-sm font-medium ${trendColor}`}>
            <TrendIcon size={14} />
            {ia > 0 ? '+' : ''}{ia.toFixed(1)}% i.a.
          </span>
        ) : (
          <span className="text-sm text-gray-400">Sin dato i.a.</span>
        )}
        <span className="text-xs text-gray-400">{fmtDate(kpi.fecha_actual)}</span>
      </div>
    </div>
  )
}
