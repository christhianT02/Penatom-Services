import { useState } from 'react'
import TripCard from '../components/TripCard'
import { WhoLegend } from '../components/WhoTag'
import { useCustomers } from '../lib/customers'
import { formatCents } from '../lib/format'
import { REASON_NAMES, useTrips, type Reason } from '../lib/trips'

export default function History() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [customer, setCustomer] = useState('')
  const [reason, setReason] = useState('')
  const [status, setStatus] = useState('')
  const { data: customers } = useCustomers('', true)
  const { data, isLoading, error } = useTrips({ from, to, customer, reason, status, limit: 200 })
  const active = [from, to, customer, reason, status].some(Boolean)
  const total = data?.reduce((a, t) => a + t.total_cents, 0) ?? 0

  return (
    <div className="space-y-3">
      <section className="space-y-2 rounded-2xl bg-white p-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-bold uppercase text-gray-500">Desde
            <input type="date" className="input mt-1 py-3" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="text-xs font-bold uppercase text-gray-500">Hasta
            <input type="date" className="input mt-1 py-3" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <select className="input py-3" value={customer} onChange={(e) => setCustomer(e.target.value)}>
          <option value="">Todos los clientes</option>
          {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <select className="input py-3" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Todos los motivos</option>
            {(Object.keys(REASON_NAMES) as Reason[]).map((r) => <option key={r} value={r}>{REASON_NAMES[r]}</option>)}
          </select>
          <select className="input py-3" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Cualquier estado</option>
            <option value="pendiente">Pendiente</option>
            <option value="pagado">Pagado</option>
          </select>
        </div>
        {active && (
          <button className="w-full text-sm font-bold underline" onClick={() => { setFrom(''); setTo(''); setCustomer(''); setReason(''); setStatus('') }}>
            Limpiar filtros
          </button>
        )}
      </section>

      {isLoading && <p className="py-6 text-center text-gray-500">Cargando…</p>}
      {error && <p className="py-6 text-center text-red-600">{(error as Error).message}</p>}
      {data && (
        <p className="px-1 text-sm font-semibold text-gray-600">
          {data.length} viaje{data.length === 1 ? '' : 's'} · {formatCents(total)} en total
        </p>
      )}
      {data?.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-gray-500">No hay viajes con estos filtros.</p>}
      <ul className="space-y-2">
        {data?.map((t) => <li key={t.id}><TripCard t={t} /></li>)}
      </ul>
      <WhoLegend />
    </div>
  )
}
