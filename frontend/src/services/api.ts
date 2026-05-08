import axios from 'axios'
import type { Categoria, KPI, Serie, SerieConDatos } from '../types'

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({ baseURL: BASE })

export const getSeries = (params?: {
  categoria?: string
  subcategoria?: string
  fuente?: string
  tema?: string
  es_favorita?: boolean
}): Promise<Serie[]> =>
  api.get('/series', { params }).then(r => r.data)

export const getSerie = (id: string): Promise<Serie> =>
  api.get(`/series/${id}`).then(r => r.data)

export const getCategorias = (): Promise<Categoria[]> =>
  api.get('/series/categorias').then(r => r.data)

export const getDatos = (
  serieId: string,
  params?: { fecha_desde?: string; fecha_hasta?: string; fused?: boolean }
): Promise<SerieConDatos> =>
  api.get(`/datos/${serieId}`, { params }).then(r => r.data)

export const getMulti = (
  serieIds: string[],
  params?: { fecha_desde?: string; fecha_hasta?: string }
): Promise<Record<string, Array<{ fecha: string; valor: number | null; fuente: string }>>> =>
  api
    .get('/datos/multi/batch', { params: { serie_ids: serieIds.join(','), ...params } })
    .then(r => r.data)

export const getKPIs = (): Promise<KPI[]> =>
  api.get('/datos/kpis/home').then(r => r.data)
