import { useState, useEffect } from 'react'
import { ChevronDown, X } from 'lucide-react'
import type { Categoria, Serie } from '../types'
import { getCategorias, getSeries } from '../services/api'

interface Props {
  selected: Serie[]
  onAdd: (s: Serie) => void
  onRemove: (id: string) => void
  categoriaFilter?: string   // restrict selector to one category (for themed pages)
}

export default function SeriesSelector({ selected, onAdd, onRemove, categoriaFilter }: Props) {
  const [categorias, setCategorias]   = useState<Categoria[]>([])
  const [categoria, setCategoria]     = useState(categoriaFilter ?? '')
  const [subcategoria, setSubcat]     = useState('')
  const [seriesOpts, setSeriesOpts]   = useState<Serie[]>([])

  // Load category tree
  useEffect(() => {
    getCategorias().then(setCategorias).catch(console.error)
  }, [])

  // Load series when category changes
  useEffect(() => {
    if (!categoria) { setSeriesOpts([]); return }
    const params: Record<string, string> = { categoria }
    if (subcategoria) params.subcategoria = subcategoria
    getSeries(params).then(setSeriesOpts).catch(console.error)
  }, [categoria, subcategoria])

  const selectedIds = new Set(selected.map(s => s.id))
  const available   = seriesOpts.filter(s => !selectedIds.has(s.id))

  const activeCat = categorias.find(c => c.categoria === categoria)

  return (
    <div className="space-y-3">
      {/* Selected series tags */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map(s => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1 px-2 py-1 bg-brand-500/10 text-brand-700 dark:text-brand-300 rounded-md text-sm"
            >
              {s.nombre}
              <button onClick={() => onRemove(s.id)} className="hover:text-red-500 transition-colors">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Dropdowns */}
      <div className="flex flex-wrap gap-2">
        {!categoriaFilter && (
          <Select
            value={categoria}
            onChange={v => { setCategoria(v); setSubcat('') }}
            placeholder="Categoría"
            options={categorias.map(c => ({ value: c.categoria, label: c.categoria }))}
          />
        )}

        {activeCat && activeCat.subcategorias.length > 0 && (
          <Select
            value={subcategoria}
            onChange={setSubcat}
            placeholder="Subcategoría"
            options={activeCat.subcategorias.map(s => ({ value: s, label: s }))}
          />
        )}

        {available.length > 0 && (
          <Select
            value=""
            onChange={id => {
              const s = available.find(s => s.id === id)
              if (s) onAdd(s)
            }}
            placeholder="Agregar serie…"
            options={available.map(s => ({ value: s.id, label: s.nombre }))}
          />
        )}
      </div>
    </div>
  )
}

function Select({
  value, onChange, placeholder, options,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  options: { value: string; label: string }[]
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="appearance-none pl-3 pr-8 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer"
      >
        <option value="">{placeholder}</option>
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
    </div>
  )
}
