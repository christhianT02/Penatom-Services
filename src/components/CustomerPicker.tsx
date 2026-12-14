import { useState } from 'react'
import { useCustomers, type Customer } from '../lib/customers'
import CustomerForm from './CustomerForm'

export type Picked = { id: string; name: string }

/** Selector de uno o varios clientes, con búsqueda y creación rápida sin salir del formulario. */
export default function CustomerPicker({
  selected,
  onAdd,
  onRemove,
}: {
  selected: Picked[]
  onAdd: (c: Picked) => void
  onRemove: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const { data } = useCustomers(q, false)
  const chosen = new Set(selected.map((s) => s.id))
  const options = (data ?? []).filter((c) => !chosen.has(c.id)).slice(0, 6)
  const exact = (data ?? []).some((c) => c.name.toLowerCase() === q.trim().toLowerCase())

  function add(c: Customer) {
    onAdd({ id: c.id, name: c.name })
    setQ('')
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {selected.map((s) => (
          <span key={s.id} className="flex items-center gap-2 rounded-full bg-ink px-3 py-2 font-semibold text-taxi">
            {s.name}
            <button type="button" aria-label={`Quitar ${s.name}`} className="text-lg leading-none" onClick={() => onRemove(s.id)}>×</button>
          </span>
        ))}
      </div>
      <input
        className="input"
        placeholder={selected.length ? 'Agregar otro pasajero…' : '🔍 Buscar pasajero'}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {(q || selected.length === 0) && (
        <ul className="overflow-hidden rounded-2xl border border-silver bg-white">
          {options.map((c) => (
            <li key={c.id}>
              <button type="button" className="block w-full px-4 py-3 text-left text-lg active:bg-silver-2" onClick={() => add(c)}>
                {c.name}
                {c.note && <span className="text-sm text-gray-500"> · {c.note}</span>}
              </button>
            </li>
          ))}
          {q.trim() && !exact && (
            <li>
              <button type="button" className="block w-full bg-taxi/30 px-4 py-3 text-left text-lg font-bold" onClick={() => setCreating(true)}>
                + Crear cliente “{q.trim()}”
              </button>
            </li>
          )}
          {options.length === 0 && !q.trim() && <li className="px-4 py-3 text-gray-500">Escribe un nombre para buscar o crear.</li>}
        </ul>
      )}
      {creating && (
        <CustomerForm
          initialName={q.trim()}
          onClose={() => setCreating(false)}
          onSaved={(c) => add(c)}
        />
      )}
    </div>
  )
}
