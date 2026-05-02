import { ChevronDown } from 'lucide-react'
import type { Informe } from '../types'

interface Props {
  informes: Informe[]
  activeId: string | null
  onSelect: (id: string) => void
  onCreate: () => void
  onRename: () => void
  onDelete: () => void
}

export default function InformeManager({
  informes,
  activeId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: Props) {
  const active = informes.find(i => i.id === activeId)

  return (
    <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-gray-200 dark:border-gray-800">
      {/* Dropdown de informes */}
      <div className="relative flex items-center">
        <select
          value={activeId ?? ''}
          onChange={e => onSelect(e.target.value)}
          className="appearance-none pl-3 pr-8 py-1.5 text-sm font-medium rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 cursor-pointer"
        >
          {informes.map(i => (
            <option key={i.id} value={i.id}>{i.nombre}</option>
          ))}
        </select>
        <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
      </div>

      {/* Acciones */}
      <button
        onClick={onCreate}
        className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
      >
        Nuevo informe
      </button>
      <button
        onClick={onRename}
        disabled={!active}
        className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-40"
      >
        Renombrar
      </button>
      <button
        onClick={onDelete}
        disabled={informes.length <= 1}
        className="px-3 py-1.5 text-sm rounded-md border border-red-200 dark:border-red-900 text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors disabled:opacity-40"
      >
        Eliminar
      </button>
    </div>
  )
}
