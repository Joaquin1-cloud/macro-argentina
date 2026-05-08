import { getSeries } from '../services/api'
import type { GraficoConfig, Serie } from '../types'

export const DEFAULTS_KEY = 'macro_argentina_defaults_loaded'

const COLORS = ['#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316']

function newId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

/** Busca en la lista de series por nombre_corto o nombre (case-insensitive, substring). */
function find(series: Serie[], fragment: string): Serie | undefined {
  const q = fragment.toLowerCase()
  return series.find(s =>
    (s.nombre_corto ?? s.nombre).toLowerCase().includes(q) ||
    s.nombre.toLowerCase().includes(q)
  )
}

function makeConfig(
  titulo: string,
  series: Serie[],
  opts: {
    transformacion?: GraficoConfig['transformacion']
    rango?: string
    nominal?: boolean
    anchura?: GraficoConfig['anchura']
    colores?: string[]
  } = {}
): GraficoConfig {
  const {
    transformacion = 'nivel',
    rango = '3A',
    nominal = true,
    anchura = 'mitad',
    colores = COLORS,
  } = opts

  const colorMap: Record<string, string> = {}
  const ejesMap: Record<string, 'left' | 'right'> = {}
  series.forEach((s, i) => {
    colorMap[s.id] = colores[i % colores.length]
    ejesMap[s.id] = 'left'
  })

  return {
    id: newId(),
    titulo,
    series,
    colores: colorMap,
    ejes: ejesMap,
    tipoGrafico: 'linea',
    transformacion,
    nominal,
    rango,
    anchura,
  }
}

/**
 * Construye los 6 gráficos preconfigurados de la home fetcheando las series
 * con es_favorita = true. Si alguna serie no existe, ese gráfico se omite.
 */
export async function buildDefaultGraficos(): Promise<GraficoConfig[]> {
  try {
    const favoritas = await getSeries({ es_favorita: true })
    const graficos: GraficoConfig[] = []

    // ── Bloque 1: El ancla — tipo de cambio y reservas ─────────────────

    // G1 — TC Oficial + Dólar libre (venta), ancho completo, 2A
    const tcOficial  = find(favoritas, 'tc oficial')
    const dolarLibre = find(favoritas, 'libre (venta)')
    const g1Series   = [tcOficial, dolarLibre].filter(Boolean) as Serie[]
    if (g1Series.length > 0) {
      graficos.push(makeConfig(
        'Tipo de cambio',
        g1Series,
        { rango: '2A', anchura: 'completo', colores: ['#0ea5e9', '#f59e0b'] }
      ))
    }

    // G2 — Reservas brutas y netas superpuestas
    const resBrutas = find(favoritas, 'reservas brutas')
    const resNetas  = find(favoritas, 'reservas netas')
    const resSeries = [resBrutas, resNetas].filter(Boolean) as Serie[]
    if (resSeries.length > 0) {
      graficos.push(makeConfig(
        'Reservas internacionales',
        resSeries,
        { rango: '3A', anchura: 'mitad', colores: ['#0ea5e9', '#f59e0b'] }
      ))
    }

    // ── Bloque 2: Política monetaria — emisión y tasas ──────────────────

    // G3 — Base monetaria (variación interanual %)
    const baseMon = find(favoritas, 'base monetaria')   // nombre_corto = 'Base monetaria'
    if (baseMon) {
      graficos.push(makeConfig(
        'Base monetaria — var. i.a.',
        [baseMon],
        { transformacion: 'var_ia', rango: '3A', anchura: 'mitad', colores: ['#8b5cf6'] }
      ))
    }

    // G4 — Tasa BADLAR (2A) — nombre_corto = 'Tasa BADLAR privada'
    const badlar = find(favoritas, 'badlar')
    if (badlar) {
      graficos.push(makeConfig(
        'Tasa BADLAR',
        [badlar],
        { rango: '2A', anchura: 'mitad', colores: ['#f59e0b'] }
      ))
    }

    // ── Bloque 3: El resultado — crédito y salud bancaria ───────────────

    // G5 — Préstamos al sector privado (variación i.a. real)
    const credito = find(favoritas, 'crédito sector') ?? find(favoritas, 'credito sector')
    if (credito) {
      graficos.push(makeConfig(
        'Préstamos al sector privado — var. i.a. real',
        [credito],
        { transformacion: 'var_ia', rango: '3A', nominal: false, anchura: 'mitad', colores: ['#10b981'] }
      ))
    }

    // G6 — Irregularidad de cartera privada — nombre_corto = 'Irregularidad (indicador)'
    const irreg = find(favoritas, 'irregularidad')
    if (irreg) {
      graficos.push(makeConfig(
        'Irregularidad de cartera',
        [irreg],
        { rango: '5A', anchura: 'mitad', colores: ['#ef4444'] }
      ))
    }

    return graficos
  } catch (err) {
    console.error('[defaultGraficos] Error al construir gráficos por defecto:', err)
    return []
  }
}
