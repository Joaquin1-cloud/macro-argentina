import type { DataPoint } from '../types'

interface SeriesData {
  nombre: string
  datos: DataPoint[]
}

interface Props {
  series: SeriesData[]
  maxRows?: number
}

function fmtVal(v: number | null): string {
  if (v == null) return '—'
  return v.toLocaleString('es-AR', { maximumFractionDigits: 4 })
}

function fmtDate(d: string): string {
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

export default function DataTable({ series, maxRows = 100 }: Props) {
  if (!series.length) return null

  // Collect all unique dates across series
  const dateSet = new Set<string>()
  for (const s of series) s.datos.forEach(p => dateSet.add(p.fecha))
  const dates = Array.from(dateSet).sort((a, b) => b.localeCompare(a)).slice(0, maxRows)

  // Build lookup: serieNombre -> fecha -> valor
  const lookup: Record<string, Record<string, number | null>> = {}
  for (const s of series) {
    lookup[s.nombre] = {}
    for (const p of s.datos) lookup[s.nombre][p.fecha] = p.valor
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-800/50">
            <th className="px-3 py-2 text-left font-medium text-gray-500 dark:text-gray-400 w-28">
              Fecha
            </th>
            {series.map(s => (
              <th key={s.nombre} className="px-3 py-2 text-right font-medium text-gray-500 dark:text-gray-400 max-w-[180px] truncate">
                {s.nombre}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {dates.map(fecha => (
            <tr key={fecha} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
              <td className="px-3 py-2 font-mono text-gray-600 dark:text-gray-400">
                {fmtDate(fecha)}
              </td>
              {series.map(s => {
                const v = lookup[s.nombre]?.[fecha] ?? null
                return (
                  <td key={s.nombre} className={`px-3 py-2 text-right tabular-nums ${v !== null && v < 0 ? 'text-red-500' : 'text-gray-900 dark:text-gray-100'}`}>
                    {fmtVal(v)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
