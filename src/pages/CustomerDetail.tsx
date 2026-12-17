import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CustomerForm from '../components/CustomerForm'
import { useCustomer } from '../lib/customers'
import WhatsAppButton from '../components/WhatsAppButton'
import WhoTag, { WhoLegend } from '../components/WhoTag'
import { formatCents, formatDate, REASON_LABEL } from '../lib/format'

export default function CustomerDetail() {
  const { id = '' } = useParams()
  const { data, isLoading, error } = useCustomer(id)
  const [editing, setEditing] = useState(false)

  if (isLoading) return <p className="py-6 text-center text-gray-500">Cargando…</p>
  if (error || !data) return <p className="py-6 text-center text-red-600">{(error as Error)?.message ?? 'No encontrado'}</p>
  const { customer: c, trips } = data

  return (
    <div className="space-y-3">
      <Link to="/clientes" className="text-sm font-semibold text-gray-600">← Clientes</Link>

      <section className="rounded-2xl bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold">{c.name}</h1>
            <p className="text-gray-500">{c.phone || 'Sin teléfono'}</p>
            {c.note && <p className="text-gray-500">{c.note}</p>}
            {!c.active && <p className="mt-1 text-sm font-bold text-red-600">Inactivo</p>}
          </div>
          <button className="rounded-xl border border-silver px-3 py-2 font-semibold" onClick={() => setEditing(true)}>Editar</button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-taxi p-4">
          <div className="text-sm font-semibold">Pendiente</div>
          <div className="text-2xl font-extrabold">{formatCents(c.pending_cents)}</div>
        </div>
        <div className="rounded-2xl bg-ink p-4 text-white">
          <div className="text-sm font-semibold text-silver">Pagado</div>
          <div className="text-2xl font-extrabold">{formatCents(c.paid_cents)}</div>
        </div>
      </div>

      {c.pending_cents > 0 && (
        <WhatsAppButton
          customerId={c.id}
          name={c.name}
          phone={c.phone}
          lines={trips.filter((t) => t.status === 'pendiente').map((t) => ({ trip_date: t.trip_date, reason: t.reason, custom_reason: t.custom_reason, share_cents: t.share_cents }))}
        />
      )}

      <h2 className="px-1 pt-2 text-lg font-extrabold">Historial de viajes</h2>
      {trips.length === 0 && <p className="rounded-2xl bg-white p-5 text-center text-gray-500">Sin viajes todavía.</p>}
      <ul className="space-y-2">
        {trips.map((t) => (
          <li key={t.id} className="flex items-center justify-between rounded-2xl bg-white p-4">
            <div>
              <div className="font-bold">{t.reason === 'otro' && t.custom_reason ? t.custom_reason : REASON_LABEL[t.reason]}</div>
              <div className="text-sm text-gray-500">
                {formatDate(t.trip_date)}{t.trip_time ? ` ${t.trip_time}` : ''}
                {t.passengers > 1 ? ` · ${formatCents(t.total_cents)} entre ${t.passengers}` : ''}
              </div>
            </div>
            <div className="text-right">
              <div className="text-lg font-extrabold">{formatCents(t.share_cents)}</div>
              <div className={`text-xs font-bold ${t.status === 'pagado' ? 'text-green-700' : 'text-amber-700'}`}>
                {t.status === 'pagado' ? 'Pagado' : 'Pendiente'}
              </div>
              <div className="mt-1 flex flex-col items-end gap-0.5">
                <WhoTag name={t.created_by} label="Registró" />
                {t.status === 'pagado' && <WhoTag name={t.paid_by} label="Cobró" />}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <WhoLegend />

      {editing && <CustomerForm customer={c} onClose={() => setEditing(false)} />}
    </div>
  )
}
