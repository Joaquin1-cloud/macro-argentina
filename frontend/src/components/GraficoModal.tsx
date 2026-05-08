import { useState, useEffect, useMemo } from 'react'
import { X, BarChart2, BarChart, LineChart as LineChartIcon, AlertTriangle } from 'lucide-react'
import { subYears, format } from 'date-fns'
import type { GraficoConfig, Serie, TipoGrafico, Transformacion, DataPoint } from '../types'
import { getDatos } from '../services/api'
import SeriesSelector from './SeriesSelector'
import ChartPanel from './ChartPanel'

const COLORS_DEFAULT = [
  '#0ea5e9', '#f59e0b', '#10b981', '#ef4444',
  '#8b5cf6', '#ec4899', '#14b8a6', '#f97316',
]

const RANGOS = ['1A', '3A', '5A', '10A', 'MAX']

const RANGO_TO_YEARS: Record<string, number | null> = {
  '1A': 1, '3A': 3, '5A': 5, '10A': 10, 'MAX': null,
}

function dateFromRango(rango: string): string | undefined {
  const years = RANGO_TO_YEARS[rango]
  if (years === null) return undefined
  return format(subYears(new Date(), years), 'yyyy-MM-dd')
}

function newId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

interface Props {
  open: boolean
  initialConfig?: GraficoConfig
  onConfirm: (config: GraficoConfig) => void
  onClose: () => void
}

export default function GraficoModal({ open, initialConfig, onConfirm, onClose }: Props) {
  const isEdit = !!initialConfig

  // ── Draft state (persiste entre pasos) ─────────────────────────────────────
  const [paso, setPaso] = useState(1)

  // Paso 1
  const [titulo, setTitulo] = useState(initialConfig?.titulo ?? '')
  const [series, setSeries] = useState<Serie[]>(initialConfig?.series ?? [])

  // Paso 2
  const [colores, setColores] = useState<Record<string, string>>(initialConfig?.colores ?? {})
  const [ejes, setEjes] = useState<Record<string, 'left' | 'right'>>(initialConfig?.ejes ?? {})
  const [tituloEjeIzq, setTituloEjeIzq] = useState(initialConfig?.tituloEjeIzq ?? '')
  const [tituloEjeDer, setTituloEjeDer] = useState(initialConfig?.tituloEjeDer ?? '')

  // Paso 3
  const [tipoGrafico, setTipoGrafico] = useState<TipoGrafico>(initialConfig?.tipoGrafico ?? 'linea')
  const [transformacion, setTransformacion] = useState<Transformacion>(initialConfig?.transformacion ?? 'nivel')
  const [nominal, setNominal] = useState(initialConfig?.nominal ?? true)
  const [rango, setRango] = useState(initialConfig?.rango ?? '5A')
  const [fechaCustomDesde, setFechaCustomDesde] = useState(initialConfig?.fechaCustomDesde ?? '')
  const [fechaCustomHasta, setFechaCustomHasta] = useState(initialConfig?.fechaCustomHasta ?? '')
  const [anchura, setAnchura] = useState<'mitad' | 'completo'>(initialConfig?.anchura ?? 'mitad')

  // Preview data
  const [previewData, setPreviewData] = useState<Record<string, DataPoint[]>>({})

  // Reset when modal opens/closes
  useEffect(() => {
    if (open) {
      setPaso(1)
      setTitulo(initialConfig?.titulo ?? '')
      setSeries(initialConfig?.series ?? [])
      setColores(initialConfig?.colores ?? {})
      setEjes(initialConfig?.ejes ?? {})
      setTituloEjeIzq(initialConfig?.tituloEjeIzq ?? '')
      setTituloEjeDer(initialConfig?.tituloEjeDer ?? '')
      setTipoGrafico(initialConfig?.tipoGrafico ?? 'linea')
      setTransformacion(initialConfig?.transformacion ?? 'nivel')
      setNominal(initialConfig?.nominal ?? true)
      setRango(initialConfig?.rango ?? '5A')
      setFechaCustomDesde(initialConfig?.fechaCustomDesde ?? '')
      setFechaCustomHasta(initialConfig?.fechaCustomHasta ?? '')
      setAnchura(initialConfig?.anchura ?? 'mitad')
      setPreviewData({})
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-assign axes when series change (only if not editing)
  useEffect(() => {
    if (series.length === 0) return
    const newColores = { ...colores }
    const newEjes = { ...ejes }
    const units = [...new Set(series.map(s => s.unidad ?? ''))]
    series.forEach((s, i) => {
      if (!newColores[s.id]) newColores[s.id] = COLORS_DEFAULT[i % COLORS_DEFAULT.length]
      if (!newEjes[s.id]) {
        newEjes[s.id] = units.length > 1 && i > 0 ? 'right' : 'left'
      }
    })
    setColores(newColores)
    setEjes(newEjes)
  }, [series]) // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch preview data when reaching paso 3 or when rango changes in paso 3
  useEffect(() => {
    if (!open || paso !== 3) return
    const fechaDesde = rango === 'custom' ? fechaCustomDesde || undefined : dateFromRango(rango)
    const fechaHasta = rango === 'custom' ? fechaCustomHasta || undefined : undefined
    for (const s of series) {
      getDatos(s.id, { fecha_desde: fechaDesde, fecha_hasta: fechaHasta })
        .then(res => setPreviewData(prev => ({ ...prev, [s.id]: res.datos })))
        .catch(console.error)
    }
  }, [open, paso, rango, fechaCustomDesde, fechaCustomHasta, series])

  const allUnitsEqual = useMemo(() => {
    const units = [...new Set(series.map(s => s.unidad ?? ''))]
    return units.length <= 1
  }, [series])

  const previewSeries = useMemo(() =>
    series.map(s => ({
      id: s.id,
      nombre: s.nombre_corto ?? s.nombre,
      unidad: s.unidad,
      datos: previewData[s.id] ?? [],
    })),
    [series, previewData]
  )

  if (!open) return null

  function handleConfirm() {
    const config: GraficoConfig = {
      id: initialConfig?.id ?? newId(),
      titulo: titulo.trim() || undefined,
      series,
      colores,
      ejes,
      tituloEjeIzq: tituloEjeIzq.trim() || undefined,
      tituloEjeDer: tituloEjeDer.trim() || undefined,
      tipoGrafico,
      transformacion,
      nominal,
      rango,
      fechaCustomDesde: fechaCustomDesde || undefined,
      fechaCustomHasta: fechaCustomHasta || undefined,
      anchura,
    }
    onConfirm(config)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-5xl max-h-[90vh] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isEdit ? 'Editar gráfico' : 'Agregar gráfico'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-md text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="flex border-b border-gray-200 dark:border-gray-800">
          {[1, 2, 3].map(n => (
            <button
              key={n}
              onClick={() => n < paso || (n === 2 && series.length > 0) || n === 1 ? setPaso(n) : undefined}
              className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                paso === n
                  ? 'border-b-2 border-brand-500 text-brand-600 dark:text-brand-400'
                  : n < paso
                    ? 'text-gray-500 hover:text-gray-700 dark:text-gray-400 cursor-pointer'
                    : 'text-gray-400 dark:text-gray-600 cursor-default'
              }`}
            >
              {n === 1 && 'Elegir series'}
              {n === 2 && 'Configurar ejes'}
              {n === 3 && 'Visual'}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Controls (izquierda) */}
          <div className="w-full md:w-1/2 overflow-y-auto p-6 space-y-5">
            {paso === 1 && (
              <Paso1
                titulo={titulo}
                onTitulo={setTitulo}
                series={series}
                onAdd={s => setSeries(prev => [...prev, s])}
                onRemove={id => setSeries(prev => prev.filter(s => s.id !== id))}
              />
            )}
            {paso === 2 && (
              <Paso2
                series={series}
                colores={colores}
                ejes={ejes}
                allUnitsEqual={allUnitsEqual}
                tituloEjeIzq={tituloEjeIzq}
                tituloEjeDer={tituloEjeDer}
                onColor={(id, c) => setColores(prev => ({ ...prev, [id]: c }))}
                onEje={(id, e) => setEjes(prev => ({ ...prev, [id]: e }))}
                onTituloIzq={setTituloEjeIzq}
                onTituloDer={setTituloEjeDer}
              />
            )}
            {paso === 3 && (
              <Paso3
                tipoGrafico={tipoGrafico}
                onTipoGrafico={setTipoGrafico}
                transformacion={transformacion}
                onTransformacion={setTransformacion}
                nominal={nominal}
                onNominal={setNominal}
                rango={rango}
                onRango={setRango}
                fechaCustomDesde={fechaCustomDesde}
                onFechaCustomDesde={setFechaCustomDesde}
                fechaCustomHasta={fechaCustomHasta}
                onFechaCustomHasta={setFechaCustomHasta}
                anchura={anchura}
                onAnchura={setAnchura}
              />
            )}
          </div>

          {/* Preview (derecha) — solo en paso 3 */}
          {paso === 3 && (
            <div className="hidden md:flex flex-col flex-1 border-l border-gray-200 dark:border-gray-800 overflow-hidden">
              <p className="px-4 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                Preview
              </p>
              {!nominal && (
                <div className="mx-4 mb-2 px-3 py-1.5 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-700 dark:text-amber-300">
                  Los valores están deflactados por IPC del INDEC
                </div>
              )}
              <div className="flex-1 px-4 pb-4 overflow-hidden">
                {previewSeries.some(s => s.datos.length > 0) ? (
                  <ChartPanel
                    series={previewSeries}
                    transformacion={transformacion}
                    tipoGrafico={tipoGrafico}
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-400 text-sm animate-pulse">
                    Cargando preview…
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50">
          <button
            onClick={() => setPaso(p => Math.max(1, p - 1))}
            disabled={paso === 1}
            className="px-4 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-40"
          >
            Atrás
          </button>
          <div className="flex gap-2">
            {paso < 3 ? (
              <button
                onClick={() => setPaso(p => p + 1)}
                disabled={paso === 1 && series.length === 0}
                className="px-4 py-2 text-sm rounded-md bg-brand-500 text-white hover:bg-brand-600 transition-colors disabled:opacity-40"
              >
                Siguiente
              </button>
            ) : (
              <button
                onClick={handleConfirm}
                disabled={series.length === 0}
                className="px-4 py-2 text-sm rounded-md bg-brand-500 text-white hover:bg-brand-600 transition-colors disabled:opacity-40"
              >
                Confirmar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Paso 1 ─────────────────────────────────────────────────────────────────────

function Paso1({
  titulo, onTitulo, series, onAdd, onRemove,
}: {
  titulo: string
  onTitulo: (t: string) => void
  series: Serie[]
  onAdd: (s: Serie) => void
  onRemove: (id: string) => void
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Título del gráfico (opcional)
        </label>
        <input
          type="text"
          value={titulo}
          onChange={e => onTitulo(e.target.value)}
          placeholder="Ej: Agregados monetarios 2020–2025"
          className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Series
        </label>
        <SeriesSelector
          selected={series}
          onAdd={onAdd}
          onRemove={onRemove}
        />
      </div>
      {series.length > 4 && (
        <div className="flex items-start gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-700 dark:text-amber-300">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          Más de 4 series puede dificultar la lectura del gráfico.
        </div>
      )}
    </div>
  )
}

// ── Paso 2 ─────────────────────────────────────────────────────────────────────

function Paso2({
  series, colores, ejes, allUnitsEqual,
  tituloEjeIzq, tituloEjeDer,
  onColor, onEje, onTituloIzq, onTituloDer,
}: {
  series: Serie[]
  colores: Record<string, string>
  ejes: Record<string, 'left' | 'right'>
  allUnitsEqual: boolean
  tituloEjeIzq: string
  tituloEjeDer: string
  onColor: (id: string, c: string) => void
  onEje: (id: string, e: 'left' | 'right') => void
  onTituloIzq: (t: string) => void
  onTituloDer: (t: string) => void
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        {series.map(s => (
          <div key={s.id} className="flex items-center gap-3">
            <input
              type="color"
              value={colores[s.id] ?? '#0ea5e9'}
              onChange={e => onColor(s.id, e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border border-gray-300 dark:border-gray-700 p-0.5 bg-transparent"
            />
            <span className="flex-1 text-sm text-gray-700 dark:text-gray-300 truncate">{s.nombre_corto ?? s.nombre}</span>
            <div title={allUnitsEqual ? 'Todas las series tienen la misma unidad' : undefined}>
              <select
                value={ejes[s.id] ?? 'left'}
                onChange={e => onEje(s.id, e.target.value as 'left' | 'right')}
                disabled={allUnitsEqual}
                className="text-sm px-2 py-1 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="left">Eje izquierdo</option>
                <option value="right">Eje derecho</option>
              </select>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-2 space-y-3 border-t border-gray-200 dark:border-gray-800">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
          Títulos de ejes
        </p>
        <div className="flex gap-3">
          <input
            type="text"
            value={tituloEjeIzq}
            onChange={e => onTituloIzq(e.target.value)}
            placeholder="Eje izquierdo"
            className="flex-1 px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <input
            type="text"
            value={tituloEjeDer}
            onChange={e => onTituloDer(e.target.value)}
            placeholder="Eje derecho"
            disabled={allUnitsEqual}
            className="flex-1 px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
          />
        </div>
      </div>
    </div>
  )
}

// ── Paso 3 ─────────────────────────────────────────────────────────────────────

const TIPO_OPCIONES: { value: TipoGrafico; icon: React.ReactNode; label: string }[] = [
  { value: 'linea',           icon: <LineChartIcon size={18} />, label: 'Línea' },
  { value: 'barras',          icon: <BarChart2 size={18} />,     label: 'Barras' },
  { value: 'barras_apiladas', icon: <BarChart size={18} />,      label: 'Apiladas' },
]

const TRANSFORMACIONES: { value: Transformacion; label: string }[] = [
  { value: 'nivel',       label: 'Nivel' },
  { value: 'var_ia',      label: 'Var. i.a.' },
  { value: 'var_mensual', label: 'Var. mensual' },
  { value: 'base100',     label: 'Base 100' },
]

function Paso3({
  tipoGrafico, onTipoGrafico,
  transformacion, onTransformacion,
  nominal, onNominal,
  rango, onRango,
  fechaCustomDesde, onFechaCustomDesde,
  fechaCustomHasta, onFechaCustomHasta,
  anchura, onAnchura,
}: {
  tipoGrafico: TipoGrafico
  onTipoGrafico: (t: TipoGrafico) => void
  transformacion: Transformacion
  onTransformacion: (t: Transformacion) => void
  nominal: boolean
  onNominal: (v: boolean) => void
  rango: string
  onRango: (r: string) => void
  fechaCustomDesde: string
  onFechaCustomDesde: (v: string) => void
  fechaCustomHasta: string
  onFechaCustomHasta: (v: string) => void
  anchura: 'mitad' | 'completo'
  onAnchura: (a: 'mitad' | 'completo') => void
}) {
  return (
    <div className="space-y-5">
      {/* Tipo de gráfico */}
      <div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Tipo de gráfico</p>
        <div className="flex gap-2">
          {TIPO_OPCIONES.map(opt => (
            <button
              key={opt.value}
              onClick={() => onTipoGrafico(opt.value)}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-md border text-xs transition-colors ${
                tipoGrafico === opt.value
                  ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                  : 'border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {opt.icon}
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rango temporal */}
      <div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Rango temporal</p>
        <div className="flex flex-wrap gap-1.5">
          {RANGOS.map(r => (
            <button
              key={r}
              onClick={() => onRango(r)}
              className={`px-3 py-1 text-sm rounded-md border transition-colors ${
                rango === r
                  ? 'border-brand-500 bg-brand-500 text-white'
                  : 'border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {r}
            </button>
          ))}
          <button
            onClick={() => onRango('custom')}
            className={`px-3 py-1 text-sm rounded-md border transition-colors ${
              rango === 'custom'
                ? 'border-brand-500 bg-brand-500 text-white'
                : 'border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            Custom
          </button>
        </div>
        {rango === 'custom' && (
          <div className="flex gap-2 mt-2">
            <input
              type="date"
              value={fechaCustomDesde}
              onChange={e => onFechaCustomDesde(e.target.value)}
              className="flex-1 px-2 py-1 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <input
              type="date"
              value={fechaCustomHasta}
              onChange={e => onFechaCustomHasta(e.target.value)}
              className="flex-1 px-2 py-1 text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        )}
      </div>

      {/* Transformación */}
      <div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Transformación</p>
        <div className="flex flex-wrap rounded-md border border-gray-300 dark:border-gray-700 overflow-hidden text-sm w-fit">
          {TRANSFORMACIONES.map(opt => (
            <button
              key={opt.value}
              onClick={() => onTransformacion(opt.value)}
              className={`px-3 py-1 transition-colors ${
                transformacion === opt.value
                  ? 'bg-brand-500 text-white'
                  : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Nominal / Real */}
      <div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Escala</p>
        <button
          onClick={() => onNominal(!nominal)}
          className={`px-3 py-1 rounded-md text-sm font-medium border transition-colors ${
            !nominal
              ? 'bg-brand-500 text-white border-brand-500'
              : 'border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          {nominal ? 'Nominal' : 'Real (deflactado)'}
        </button>
      </div>

      {/* Anchura */}
      <div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Tamaño en la grilla</p>
        <div className="flex rounded-md border border-gray-300 dark:border-gray-700 overflow-hidden text-sm w-fit">
          <button
            onClick={() => onAnchura('mitad')}
            className={`px-4 py-1 transition-colors ${
              anchura === 'mitad'
                ? 'bg-brand-500 text-white'
                : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            Mitad
          </button>
          <button
            onClick={() => onAnchura('completo')}
            className={`px-4 py-1 transition-colors ${
              anchura === 'completo'
                ? 'bg-brand-500 text-white'
                : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
          >
            Ancho completo
          </button>
        </div>
      </div>
    </div>
  )
}
