import { useState } from 'react'
import { Link } from 'react-router-dom'
import CustomerForm from '../components/CustomerForm'
import { useCustomers } from '../lib/customers'
import { formatCents } from '../lib/format'

export default function Customers() {
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const [creating, setCreating] = useState(false)
  const { data, isLoading, error } = useCustomers(q, all)

  return (
    <div className="space-y-3">
      <input className="input" type="search" placeholder="🔍 Buscar por nombre" value={q} onChange={(e) => setQ(e.target.value)} />
      <label className="flex items-center gap-2 px-1 text-sm text-gray-600">
        <input type="checkbox" className="h-5 w-5 accent-black" checked={all} onChange={(e) => setAll(e.target.checked)} />
        Mostrar también inactivos
      </label>

      {isLoading && <p className="py-6 text-center text-gray-500">Cargando…</p>}
      {error && <p className="py-6 text-center text-red-600">{(error as Error).message}</p>}
      {data?.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-center text-gray-500">
          {q ? 'Sin resultados.' : 'Aún no hay clientes. Crea el primero 👇'}
        </p>
      )}

      <ul className="space-y-2">
        {data?.map((c) => (
          <li key={c.id}>
            <Link to={`/clientes/${c.id}`} className={`flex items-center justify-between rounded-2xl bg-white p-4 active:scale-[.99] ${c.active ? '' : 'opacity-50'}`}>
              <div className="min-w-0">
                <div className="truncate text-lg font-bold">{c.name}</div>
                <div className="truncate text-sm text-gray-500">{c.phone || 'Sin teléfono'}{c.note ? ` · ${c.note}` : ''}</div>
              </div>
              {c.pending_cents > 0 && (
                <span className="ml-3 shrink-0 rounded-full bg-taxi px-3 py-1 text-sm font-extrabold">
                  Debe {formatCents(c.pending_cents)}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <div className="sticky bottom-0 pt-2">
        <button className="btn btn-dark shadow-lg" onClick={() => setCreating(true)}>+ Nuevo cliente</button>
      </div>
      {creating && <CustomerForm onClose={() => setCreating(false)} />}
    </div>
  )
}
