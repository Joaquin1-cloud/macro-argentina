export interface Serie {
  id: string
  api_id_excel: string | null
  id_api: string | null
  nombre: string
  categoria: string
  subcategoria: string | null
  unidad: string | null
  frecuencia: 'diaria' | 'mensual'
  fuente: string
  activa: boolean
  nombre_corto: string | null
  descripcion: string | null
  tema: string | null
  es_favorita: boolean
  orden_display: number | null
  nota_tecnica: string | null
}

export interface DataPoint {
  fecha: string   // "YYYY-MM-DD"
  valor: number | null
}

export interface SerieConDatos {
  serie: Serie
  datos: DataPoint[]
}

export interface KPI {
  serie_id: string
  nombre: string
  categoria: string
  unidad: string | null
  valor_actual: number | null
  fecha_actual: string | null
  variacion_ia: number | null
  fuente: string
}

export interface Categoria {
  categoria: string
  subcategorias: string[]
}

export type Transformacion = 'nivel' | 'var_ia' | 'var_mensual' | 'base100'
export type TipoGrafico    = 'linea' | 'barras' | 'barras_apiladas'

export interface GraficoConfig {
  id: string
  titulo?: string
  series: Serie[]
  colores: Record<string, string>           // serieId → color hex
  ejes: Record<string, 'left' | 'right'>   // serieId → eje
  tituloEjeIzq?: string
  tituloEjeDer?: string
  tipoGrafico: TipoGrafico
  transformacion: Transformacion
  nominal: boolean
  rango: string                              // '1A' | '3A' | '5A' | '10A' | 'MAX'
  fechaCustomDesde?: string
  fechaCustomHasta?: string
  anchura: 'mitad' | 'completo'
}

export interface Informe {
  id: string
  nombre: string
  graficos: GraficoConfig[]
  orden: string[]   // array de GraficoConfig.id para el orden drag-and-drop
}
