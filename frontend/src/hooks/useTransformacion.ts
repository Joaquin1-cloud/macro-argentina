import { useMemo } from 'react'
import type { DataPoint, Transformacion } from '../types'

/**
 * Apply a transformation to a sorted array of DataPoint.
 * Calculations happen entirely in the frontend, over already-downloaded data.
 */
export function applyTransformacion(
  data: DataPoint[],
  transformacion: Transformacion,
  base100fecha?: string,
): DataPoint[] {
  if (!data.length) return []

  if (transformacion === 'nivel') return data

  if (transformacion === 'var_ia') {
    return data.map((pt, i) => {
      if (pt.valor == null) return { ...pt, valor: null }
      // Find value 12 months back
      const targetDate = new Date(pt.fecha)
      targetDate.setFullYear(targetDate.getFullYear() - 1)
      const targetStr = targetDate.toISOString().slice(0, 10)

      // Find closest available date <= targetStr
      const candidates = data.slice(0, i).filter(p => p.fecha <= targetStr)
      if (!candidates.length) return { ...pt, valor: null }
      const old = candidates[candidates.length - 1].valor
      if (old == null || old === 0) return { ...pt, valor: null }
      return { ...pt, valor: ((pt.valor / old) - 1) * 100 }
    })
  }

  if (transformacion === 'var_mensual') {
    return data.map((pt, i) => {
      if (pt.valor == null || i === 0) return { ...pt, valor: null }
      const prev = data[i - 1].valor
      if (prev == null || prev === 0) return { ...pt, valor: null }
      return { ...pt, valor: ((pt.valor / prev) - 1) * 100 }
    })
  }

  if (transformacion === 'base100') {
    const refDate = base100fecha ?? data[0].fecha
    const refPt   = data.find(p => p.fecha >= refDate)
    const refVal  = refPt?.valor
    if (refVal == null || refVal === 0) return data
    return data.map(pt => ({
      ...pt,
      valor: pt.valor != null ? (pt.valor / refVal) * 100 : null,
    }))
  }

  return data
}

export function useTransformacion(
  data: DataPoint[],
  transformacion: Transformacion,
  base100fecha?: string,
): DataPoint[] {
  return useMemo(
    () => applyTransformacion(data, transformacion, base100fecha),
    [data, transformacion, base100fecha],
  )
}
