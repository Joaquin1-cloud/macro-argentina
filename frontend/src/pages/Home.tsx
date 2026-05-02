import { useState } from 'react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import type { GraficoConfig } from '../types'
import { useInformes } from '../hooks/useInformes'
import InformeManager from '../components/InformeManager'
import GraficoCard from '../components/GraficoCard'
import GraficoModal from '../components/GraficoModal'

export default function Home() {
  const {
    informes,
    activeId,
    activeInforme,
    setActiveId,
    createInforme,
    renameInforme,
    deleteInforme,
    addGrafico,
    updateGrafico,
    removeGrafico,
    reorderGraficos,
  } = useInformes()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingGrafico, setEditingGrafico] = useState<GraficoConfig | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  function handleDragEnd(event: DragEndEvent) {
    if (!activeInforme) return
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = activeInforme.orden.indexOf(String(active.id))
    const newIndex = activeInforme.orden.indexOf(String(over.id))
    if (oldIndex === -1 || newIndex === -1) return
    reorderGraficos(activeInforme.id, arrayMove(activeInforme.orden, oldIndex, newIndex))
  }

  function handleCreate() {
    const nombre = window.prompt('Nombre del nuevo informe:')
    if (nombre?.trim()) createInforme(nombre.trim())
  }

  function handleRename() {
    if (!activeInforme) return
    const nombre = window.prompt('Nuevo nombre:', activeInforme.nombre)
    if (nombre?.trim()) renameInforme(activeInforme.id, nombre.trim())
  }

  function handleDelete() {
    if (!activeInforme) return
    if (window.confirm(`¿Eliminar el informe "${activeInforme.nombre}"?`)) {
      deleteInforme(activeInforme.id)
    }
  }

  function handleConfirm(config: GraficoConfig) {
    if (!activeInforme) return
    if (editingGrafico) {
      updateGrafico(activeInforme.id, config)
    } else {
      addGrafico(activeInforme.id, config)
    }
    setModalOpen(false)
    setEditingGrafico(null)
  }

  function openEdit(g: GraficoConfig) {
    setEditingGrafico(g)
    setModalOpen(true)
  }

  function openNew() {
    setEditingGrafico(null)
    setModalOpen(true)
  }

  const graficos = activeInforme
    ? activeInforme.orden
        .map(id => activeInforme.graficos.find(g => g.id === id))
        .filter((g): g is GraficoConfig => !!g)
    : []

  return (
    <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <InformeManager
        informes={informes}
        activeId={activeId}
        onSelect={setActiveId}
        onCreate={handleCreate}
        onRename={handleRename}
        onDelete={handleDelete}
      />

      {graficos.length === 0 ? (
        <EmptyState onAdd={openNew} />
      ) : (
        <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={activeInforme!.orden} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-2 gap-4">
                {graficos.map(g => (
                  <GraficoCard
                    key={g.id}
                    config={g}
                    onEdit={() => openEdit(g)}
                    onDelete={() => activeInforme && removeGrafico(activeInforme.id, g.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <div className="flex justify-center pt-2">
            <button
              onClick={openNew}
              className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg border border-dashed border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-brand-500 hover:text-brand-500 transition-colors"
            >
              <Plus size={16} />
              Agregar gráfico
            </button>
          </div>
        </>
      )}

      <GraficoModal
        open={modalOpen}
        initialConfig={editingGrafico ?? undefined}
        onConfirm={handleConfirm}
        onClose={() => { setModalOpen(false); setEditingGrafico(null) }}
      />
    </main>
  )
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
        <Plus size={28} className="text-gray-400" />
      </div>
      <div>
        <p className="text-lg font-semibold text-gray-700 dark:text-gray-300">
          Este informe está vacío
        </p>
        <p className="text-sm text-gray-400 mt-1">
          Agregá tu primer gráfico para empezar
        </p>
      </div>
      <button
        onClick={onAdd}
        className="px-5 py-2.5 rounded-lg bg-brand-500 text-white text-sm font-medium hover:bg-brand-600 transition-colors"
      >
        Agregar primer gráfico
      </button>
    </div>
  )
}
