import type { Transformacion, TipoGrafico } from '../types'

interface Props {
  transformacion: Transformacion
  onTransformacion: (t: Transformacion) => void
  tipoGrafico: TipoGrafico
  onTipoGrafico: (t: TipoGrafico) => void
  nominal: boolean
  onNominal: (v: boolean) => void
  rango: string
  onRango: (r: string) => void
}

const TRANSFORMACIONES: { value: Transformacion; label: string }[] = [
  { value: 'nivel',      label: 'Nivel' },
  { value: 'var_ia',     label: 'Var. i.a. (%)' },
  { value: 'var_mensual',label: 'Var. mensual (%)' },
  { value: 'base100',    label: 'Base 100' },
]

const GRAFICOS: { value: TipoGrafico; label: string }[] = [
  { value: 'linea',          label: 'Línea' },
  { value: 'barras',         label: 'Barras' },
  { value: 'barras_apiladas',label: 'Barras apiladas' },
]

const RANGOS = ['1A', '3A', '5A', '10A', 'MAX']

export default function ChartControls({
  transformacion, onTransformacion,
  tipoGrafico, onTipoGrafico,
  nominal, onNominal,
  rango, onRango,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Transformación */}
      <SegmentedControl
        options={TRANSFORMACIONES}
        value={transformacion}
        onChange={v => onTransformacion(v as Transformacion)}
      />

      {/* Tipo de gráfico */}
      <SegmentedControl
        options={GRAFICOS}
        value={tipoGrafico}
        onChange={v => onTipoGrafico(v as TipoGrafico)}
      />

      {/* Rango temporal */}
      <SegmentedControl
        options={RANGOS.map(r => ({ value: r, label: r }))}
        value={rango}
        onChange={onRango}
      />

      {/* Nominal / Real */}
      <button
        onClick={() => onNominal(!nominal)}
        className={`px-3 py-1 rounded-md text-sm font-medium border transition-colors ${
          !nominal
            ? 'bg-brand-500 text-white border-brand-500'
            : 'border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
        }`}
      >
        {nominal ? 'Nominal' : 'Real'}
      </button>
    </div>
  )
}

function SegmentedControl({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="flex rounded-md border border-gray-300 dark:border-gray-700 overflow-hidden text-sm">
      {options.map(opt => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1 transition-colors ${
            value === opt.value
              ? 'bg-brand-500 text-white'
              : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
