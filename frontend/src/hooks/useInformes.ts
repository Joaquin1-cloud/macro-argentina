import { useState, useCallback } from 'react'
import type { GraficoConfig, Informe } from '../types'

const STORAGE_KEY = 'macro_argentina_informes'

interface StoredState {
  informes: Informe[]
  activeId: string | null
}

function newId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

function makeInformeVacio(nombre: string): Informe {
  return { id: newId(), nombre, graficos: [], orden: [] }
}

function load(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as StoredState
  } catch { /* noop */ }
  return { informes: [], activeId: null }
}

function save(state: StoredState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function initState(): StoredState {
  const stored = load()
  if (stored.informes.length === 0) {
    const primer = makeInformeVacio('Mi informe')
    return { informes: [primer], activeId: primer.id }
  }
  if (!stored.activeId || !stored.informes.find(i => i.id === stored.activeId)) {
    return { ...stored, activeId: stored.informes[0].id }
  }
  return stored
}

export function useInformes() {
  const [state, setState] = useState<StoredState>(initState)

  const update = useCallback((fn: (prev: StoredState) => StoredState) => {
    setState(prev => {
      const next = fn(prev)
      save(next)
      return next
    })
  }, [])

  const activeInforme = state.informes.find(i => i.id === state.activeId) ?? null

  const setActiveId = useCallback((id: string) => {
    update(s => ({ ...s, activeId: id }))
  }, [update])

  const createInforme = useCallback((nombre: string): string => {
    const informe = makeInformeVacio(nombre)
    update(s => ({ informes: [...s.informes, informe], activeId: informe.id }))
    return informe.id
  }, [update])

  const renameInforme = useCallback((id: string, nombre: string) => {
    update(s => ({
      ...s,
      informes: s.informes.map(i => i.id === id ? { ...i, nombre } : i),
    }))
  }, [update])

  const deleteInforme = useCallback((id: string) => {
    update(s => {
      const informes = s.informes.filter(i => i.id !== id)
      if (informes.length === 0) {
        const nuevo = makeInformeVacio('Mi informe')
        return { informes: [nuevo], activeId: nuevo.id }
      }
      const activeId = s.activeId === id ? informes[0].id : s.activeId
      return { informes, activeId }
    })
  }, [update])

  const addGrafico = useCallback((informeId: string, grafico: GraficoConfig) => {
    update(s => ({
      ...s,
      informes: s.informes.map(i =>
        i.id === informeId
          ? { ...i, graficos: [...i.graficos, grafico], orden: [...i.orden, grafico.id] }
          : i
      ),
    }))
  }, [update])

  const updateGrafico = useCallback((informeId: string, grafico: GraficoConfig) => {
    update(s => ({
      ...s,
      informes: s.informes.map(i =>
        i.id === informeId
          ? { ...i, graficos: i.graficos.map(g => g.id === grafico.id ? grafico : g) }
          : i
      ),
    }))
  }, [update])

  const removeGrafico = useCallback((informeId: string, graficoId: string) => {
    update(s => ({
      ...s,
      informes: s.informes.map(i =>
        i.id === informeId
          ? {
              ...i,
              graficos: i.graficos.filter(g => g.id !== graficoId),
              orden: i.orden.filter(id => id !== graficoId),
            }
          : i
      ),
    }))
  }, [update])

  const reorderGraficos = useCallback((informeId: string, newOrden: string[]) => {
    update(s => ({
      ...s,
      informes: s.informes.map(i =>
        i.id === informeId ? { ...i, orden: newOrden } : i
      ),
    }))
  }, [update])

  /** Reemplaza todos los gráficos de un informe (usado para restaurar vista por defecto). */
  const replaceGraficos = useCallback((informeId: string, graficos: GraficoConfig[]) => {
    update(s => ({
      ...s,
      informes: s.informes.map(i =>
        i.id === informeId
          ? { ...i, graficos, orden: graficos.map(g => g.id) }
          : i
      ),
    }))
  }, [update])

  return {
    informes: state.informes,
    activeId: state.activeId,
    activeInforme,
    setActiveId,
    createInforme,
    renameInforme,
    deleteInforme,
    addGrafico,
    updateGrafico,
    removeGrafico,
    reorderGraficos,
    replaceGraficos,
  }
}
