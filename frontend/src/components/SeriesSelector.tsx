import { useState, useEffect, useMemo } from 'react'
import {
  Search, X, ChevronLeft, Star, Info,
  Landmark, CircleDollarSign, Percent, Building2, TrendingUp, Globe, HelpCircle,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Serie } from '../types'
import { getSeries } from '../services/api'

interface Props {
  selected: Serie[]
  onAdd: (s: Serie) => void
  onRemove: (id: string) => void
  /** Si está presente, restringe a esa categoría (modo ThematicPage) */
  categoriaFilter?: string
}

// ── Configuración de temas ─────────────────────────────────────────────────

const TEMAS_ORDEN = [
  'Tipo de cambio y reservas',
  'Política monetaria',
  'Tasas de interés',
  'Depósitos y crédito',
  'Precios y salarios',
  'Sector externo',
]

const TEMA_CONFIG: Record<string, { Icon: LucideIcon; descripcion: string; color: string }> = {
  'Tipo de cambio y reservas': {
    Icon: Landmark,
    descripcion: 'TC oficial, reservas brutas y netas',
    color: 'text-blue-500',
  },
  'Política monetaria': {
    Icon: CircleDollarSign,
    descripcion: 'Base monetaria, M1, M2, M3',
    color: 'text-purple-500',
  },
  'Tasas de interés': {
    Icon: Percent,
    descripcion: 'BADLAR, tasas activas y pasivas',
    color: 'text-amber-500',
  },
  'Depósitos y crédito': {
    Icon: Building2,
    descripcion: 'Depósitos, préstamos, irregularidad',
    color: 'text-emerald-500',
  },
  'Precios y salarios': {
    Icon: TrendingUp,
    descripcion: 'CER, UVA, UVI e índices de precios',
    color: 'text-rose-500',
  },
  'Sector externo': {
    Icon: Globe,
    descripcion: 'Balance BCRA, activos externos',
    color: 'text-teal-500',
  },
}

// ── Componente principal ───────────────────────────────────────────────────

export default function SeriesSelector({ selected, onAdd, onRemove, categoriaFilter }: Props) {
  const [allSeries, setAllSeries] = useState<Serie[]>([])
  const [loading, setLoading]     = useState(true)
  const [busqueda, setBusqueda]   = useState('')
  const [temaActivo, setTemaActivo] = useState<string | null>(null)

  const selectedIds = useMemo(() => new Set(selected.map(s => s.id)), [selected])

  // Fetch al montar
  useEffect(() => {
    setLoading(true)
    const params = categoriaFilter ? { categoria: categoriaFilter } : {}
    getSeries(params)
      .then(setAllSeries)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [categoriaFilter])

  // Agrupación por tema (para modo sin filtro)
  const byTema = useMemo(() => {
    const map = new Map<string, Serie[]>()
    for (const s of allSeries) {
      const t = s.tema ?? 'Otros'
      if (!map.has(t)) map.set(t, [])
      map.get(t)!.push(s)
    }
    return map
  }, [allSeries])

  const temasDisponibles = TEMAS_ORDEN.filter(t => byTema.has(t))

  // Búsqueda global
  const searchResults = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return null
    return allSeries.filter(s =>
      (s.nombre_corto ?? s.nombre).toLowerCase().includes(q) ||
      (s.descripcion ?? '').toLowerCase().includes(q) ||
      s.nombre.toLowerCase().includes(q)
    )
  }, [busqueda, allSeries])

  function toggleSerie(s: Serie) {
    if (selectedIds.has(s.id)) onRemove(s.id)
    else onAdd(s)
  }

  // ── Modo ThematicPage: lista simple por categoría ─────────────────────
  if (categoriaFilter) {
    return <CategoriaListView
      allSeries={allSeries}
      selected={selected}
      loading={loading}
      busqueda={busqueda}
      onBusqueda={setBusqueda}
      onAdd={onAdd}
      onRemove={onRemove}
    />
  }

  // ── Modo constructor (GraficoModal): tema cards ───────────────────────

  return (
    <div className="space-y-3">
      {/* Búsqueda global */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          value={busqueda}
          onChange={e => { setBusqueda(e.target.value); setTemaActivo(null) }}
          placeholder="Buscar en todos los temas…"
          className="w-full pl-8 pr-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busqueda && (
          <button
            onClick={() => setBusqueda('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Área central */}
      {loading ? (
        <p className="text-sm text-gray-400 animate-pulse py-4 text-center">Cargando series…</p>
      ) : searchResults !== null ? (
        // Resultados de búsqueda agrupados por tema
        <SearchResultsView
          results={searchResults}
          selectedIds={selectedIds}
          onToggle={toggleSerie}
        />
      ) : temaActivo !== null ? (
        // Lista de series del tema seleccionado
        <TemaListView
          tema={temaActivo}
          series={byTema.get(temaActivo) ?? []}
          selectedIds={selectedIds}
          onToggle={toggleSerie}
          onBack={() => setTemaActivo(null)}
        />
      ) : (
        // Cards de temas
        <TemaCardsView
          temas={temasDisponibles}
          byTema={byTema}
          selectedIds={selectedIds}
          onSelect={setTemaActivo}
        />
      )}

      {/* Chips de series seleccionadas */}
      <SelectedChips selected={selected} onRemove={onRemove} />
    </div>
  )
}

// ── Sub-vistas ─────────────────────────────────────────────────────────────

function TemaCardsView({
  temas, byTema, selectedIds, onSelect,
}: {
  temas: string[]
  byTema: Map<string, Serie[]>
  selectedIds: Set<string>
  onSelect: (t: string) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {temas.map(tema => {
        const config = TEMA_CONFIG[tema]
        const Icon   = config?.Icon ?? HelpCircle
        const series = byTema.get(tema) ?? []
        const selCount = series.filter(s => selectedIds.has(s.id)).length

        return (
          <button
            key={tema}
            onClick={() => onSelect(tema)}
            className="flex items-start gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/20 transition-colors text-left"
          >
            <Icon size={20} className={config?.color ?? 'text-gray-400'} />
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-800 dark:text-gray-200 leading-tight">{tema}</p>
              <p className="text-xs text-gray-400 mt-0.5 leading-tight">{config?.descripcion}</p>
              <p className="text-xs text-gray-400 mt-1">
                {series.length} series{selCount > 0 && (
                  <span className="ml-1 text-brand-500 font-medium">· {selCount} sel.</span>
                )}
              </p>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function TemaListView({
  tema, series, selectedIds, onToggle, onBack,
}: {
  tema: string
  series: Serie[]
  selectedIds: Set<string>
  onToggle: (s: Serie) => void
  onBack: () => void
}) {
  const [hovered, setHovered] = useState<Serie | null>(null)

  return (
    <div className="space-y-2">
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-brand-500 hover:text-brand-600 transition-colors"
      >
        <ChevronLeft size={14} />
        Volver a temas
      </button>
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{tema}</p>
      <div className="flex gap-3 items-start">
        <div className="flex-1 min-w-0 max-h-72 overflow-y-auto space-y-0.5 rounded-md border border-gray-200 dark:border-gray-800 p-1">
          {series.map(s => (
            <SerieRow
              key={s.id}
              serie={s}
              selected={selectedIds.has(s.id)}
              onToggle={() => onToggle(s)}
              onHoverEnter={() => setHovered(s)}
              onHoverLeave={() => setHovered(h => h?.id === s.id ? null : h)}
            />
          ))}
        </div>
        <div className="w-52 shrink-0">
          {hovered && <InfoPanel serie={hovered} />}
        </div>
      </div>
    </div>
  )
}

function SearchResultsView({
  results, selectedIds, onToggle,
}: {
  results: Serie[]
  selectedIds: Set<string>
  onToggle: (s: Serie) => void
}) {
  const [hovered, setHovered] = useState<Serie | null>(null)

  if (results.length === 0) {
    return <p className="text-sm text-gray-400 py-2 text-center">Sin resultados.</p>
  }

  // Agrupar por tema
  const grouped = new Map<string, Serie[]>()
  for (const s of results) {
    const t = s.tema ?? 'Otros'
    if (!grouped.has(t)) grouped.set(t, [])
    grouped.get(t)!.push(s)
  }

  const temas = TEMAS_ORDEN.filter(t => grouped.has(t))
  const otros = grouped.get('Otros') ?? []

  return (
    <div className="flex gap-3 items-start">
      <div className="flex-1 min-w-0 max-h-72 overflow-y-auto space-y-3 rounded-md border border-gray-200 dark:border-gray-800 p-2">
        {[...temas, ...(otros.length ? ['Otros'] : [])].map(tema => (
          <div key={tema}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide px-1 mb-1">{tema}</p>
            {(grouped.get(tema) ?? []).map(s => (
              <SerieRow
                key={s.id}
                serie={s}
                selected={selectedIds.has(s.id)}
                onToggle={() => onToggle(s)}
                onHoverEnter={() => setHovered(s)}
                onHoverLeave={() => setHovered(h => h?.id === s.id ? null : h)}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="w-52 shrink-0">
        {hovered && <InfoPanel serie={hovered} />}
      </div>
    </div>
  )
}

// ── Lista modo categoría (ThematicPage) ───────────────────────────────────

function CategoriaListView({
  allSeries, selected, loading, busqueda, onBusqueda, onAdd, onRemove,
}: {
  allSeries: Serie[]
  selected: Serie[]
  loading: boolean
  busqueda: string
  onBusqueda: (v: string) => void
  onAdd: (s: Serie) => void
  onRemove: (id: string) => void
}) {
  const [hovered, setHovered] = useState<Serie | null>(null)
  const selectedIds = useMemo(() => new Set(selected.map(s => s.id)), [selected])

  const disponibles = allSeries.filter(s => !selectedIds.has(s.id))
  const filtradas = busqueda.trim()
    ? disponibles.filter(s =>
        (s.nombre_corto ?? s.nombre).toLowerCase().includes(busqueda.toLowerCase()) ||
        s.nombre.toLowerCase().includes(busqueda.toLowerCase())
      )
    : disponibles

  return (
    <div className="space-y-3">
      <SelectedChips selected={selected} onRemove={onRemove} />
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          value={busqueda}
          onChange={e => onBusqueda(e.target.value)}
          placeholder="Buscar serie…"
          className="w-full pl-8 pr-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>
      {loading ? (
        <p className="text-sm text-gray-400 animate-pulse">Cargando series…</p>
      ) : filtradas.length === 0 ? (
        <p className="text-sm text-gray-400">
          {busqueda ? 'Sin resultados.' : 'Todas las series ya fueron agregadas.'}
        </p>
      ) : (
        <div className="flex gap-3 items-start">
          <div className="flex-1 min-w-0 max-h-64 overflow-y-auto space-y-1 rounded-md border border-gray-200 dark:border-gray-800 p-1">
            {filtradas.map(s => (
              <SerieRow
                key={s.id}
                serie={s}
                selected={false}
                onToggle={() => onAdd(s)}
                onHoverEnter={() => setHovered(s)}
                onHoverLeave={() => setHovered(h => h?.id === s.id ? null : h)}
              />
            ))}
          </div>
          <div className="w-52 shrink-0">
            {hovered && <InfoPanel serie={hovered} />}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Fila de serie ──────────────────────────────────────────────────────────

function SerieRow({ serie, selected, onToggle, onHoverEnter, onHoverLeave }: {
  serie: Serie
  selected: boolean
  onToggle: () => void
  onHoverEnter?: () => void
  onHoverLeave?: () => void
}) {
  const label = serie.nombre_corto ?? serie.nombre

  return (
    <button
      onClick={onToggle}
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors ${
        selected
          ? 'bg-brand-500/10 text-brand-700 dark:text-brand-300'
          : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
      }`}
    >
      {/* Checkbox visual */}
      <span className={`w-4 h-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
        selected
          ? 'bg-brand-500 border-brand-500'
          : 'border-gray-300 dark:border-gray-600'
      }`}>
        {selected && (
          <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 10">
            <path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>

      <span className="flex-1 min-w-0">
        <span className="text-sm font-medium truncate block">{label}</span>
        {serie.unidad && (
          <span className="text-xs text-gray-400 truncate block">{serie.unidad}</span>
        )}
      </span>

      {serie.es_favorita && (
        <span className="shrink-0 flex items-center gap-0.5 text-amber-500 text-xs font-medium">
          <Star size={10} fill="currentColor" />
          <span className="hidden sm:inline">Dest.</span>
        </span>
      )}
    </button>
  )
}

// ── Panel de información (hover) ──────────────────────────────────────────

function InfoPanel({ serie }: { serie: Serie }) {
  return (
    <div className="p-2.5 rounded-md bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 text-xs space-y-1.5">
      <div className="flex items-start gap-1.5">
        <Info size={12} className="shrink-0 mt-0.5 text-gray-400" />
        <p className="font-medium text-gray-700 dark:text-gray-200 leading-snug">{serie.nombre}</p>
      </div>
      {serie.descripcion && (
        <p className="text-gray-500 dark:text-gray-400 leading-snug pl-[18px]">{serie.descripcion}</p>
      )}
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-gray-400 pl-[18px]">
        {serie.fuente && <span>Fuente: <span className="text-gray-500 dark:text-gray-300">{serie.fuente}</span></span>}
        {serie.frecuencia && <span>Frecuencia: <span className="text-gray-500 dark:text-gray-300">{serie.frecuencia}</span></span>}
        {serie.unidad && <span>Unidad: <span className="text-gray-500 dark:text-gray-300">{serie.unidad}</span></span>}
      </div>
      {serie.nota_tecnica && (
        <p className="text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-700 pt-1.5 leading-snug pl-[18px]">
          <span className="font-medium text-gray-600 dark:text-gray-300">Nota: </span>
          {serie.nota_tecnica}
        </p>
      )}
    </div>
  )
}

// ── Chips de seleccionadas ─────────────────────────────────────────────────

function SelectedChips({ selected, onRemove }: {
  selected: Serie[]
  onRemove: (id: string) => void
}) {
  if (selected.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {selected.map(s => (
        <span
          key={s.id}
          className="inline-flex items-center gap-1 px-2 py-1 bg-brand-500/10 text-brand-700 dark:text-brand-300 rounded-md text-sm"
        >
          {s.nombre_corto ?? s.nombre}
          <button onClick={() => onRemove(s.id)} className="hover:text-red-500 transition-colors">
            <X size={12} />
          </button>
        </span>
      ))}
    </div>
  )
}
