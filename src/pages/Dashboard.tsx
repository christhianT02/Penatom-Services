import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDashboard, usePay, type Debtor } from '../lib/dashboard'
import { formatCents, formatDate } from '../lib/format'
import { useSession } from '../lib/session'
import { REASON_NAMES, useDeleteTrip } from '../lib/trips'
import WhatsAppButton from '../components/WhatsAppButton'
import WhoTag, { WhoLegend } from '../components/WhoTag'

function Stat({ label, value, dark }: { label: string; value: string; dark?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${dark ? 'bg-ink text-white' : 'bg-white'}`}>
      <div className={`text-xs font-bold uppercase tracking-wide ${dark ? 'text-silver' : 'text-gray-500'}`}>{label}</div>
      <div className="mt-1 text-2xl font-extrabold">{value}</div>
    </div>
  )
}

function DebtorCard({ d }: { d: Debtor }) {
  const [open, setOpen] = useState(false)
  const { who } = useSession()
  const pay = usePay()
  const del = useDeleteTrip()
  const [error, setError] = useState('')

  async function run(fn: () => Promise<unknown>) {
    setError('')
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const payAll = () => {
    if (window.confirm(`¿Marcar como pagado todo lo de ${d.name}? (${formatCents(d.total_cents)} en ${d.count} viaje${d.count === 1 ? '' : 's'})`))
      run(() => pay.mutateAsync({ actor: who!, customer_id: d.customer_id }))
  }
  const payOne = (id: string) => run(() => pay.mutateAsync({ actor: who!, passenger_ids: [id] }))
  const removeTrip = (tripId: string, shared: number) => {
    const extra = shared > 1 ? ` Es un viaje compartido: también se borrará la deuda de los otros ${shared - 1} pasajero(s).` : ''
    if (window.confirm(`¿Eliminar este viaje?${extra} No se puede deshacer.`)) run(() => del.mutateAsync(tripId))
  }

  return (
    <li className="overflow-hidden rounded-2xl bg-white">
      <button className="flex w-full items-center justify-between gap-3 p-4 text-left" onClick={() => setOpen(!open)}>
        <div className="min-w-0">
          <div className="truncate text-lg font-extrabold">{d.name}</div>
          <div className="text-sm text-gray-500">
            {d.count} viaje{d.count === 1 ? '' : 's'} pendiente{d.count === 1 ? '' : 's'}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-taxi px-3 py-1.5 text-lg font-extrabold">{formatCents(d.total_cents)}</span>
          <span className={`text-gray-400 transition ${open ? 'rotate-180' : ''}`}>▾</span>
        </div>
      </button>

      {open && (
        <div className="space-y-2 border-t border-silver-2 p-3">
          {d.items.map((it) => (
            <div key={it.id} className="rounded-xl bg-silver-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold">
                    {formatDate(it.trip_date)} · {it.reason === 'otro' && it.custom_reason ? it.custom_reason : REASON_NAMES[it.reason]}
                  </div>
                  <div className="mt-0.5"><WhoTag name={it.created_by} label="Registró" /></div>
                  {it.passengers > 1 && (
                    <div className="text-sm text-gray-500">
                      Compartido: {formatCents(it.total_cents)} entre {it.passengers}
                    </div>
                  )}
                </div>
                <div className="text-lg font-extrabold">{formatCents(it.share_cents)}</div>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-sm font-bold">
                <button className="rounded-lg bg-green-600 py-2.5 text-white disabled:opacity-50" disabled={pay.isPending} onClick={() => payOne(it.id)}>
                  Pagado ✓
                </button>
                <Link to={`/viajes/${it.trip_id}/editar`} className="rounded-lg bg-white py-2.5 text-center">Editar</Link>
                <button className="rounded-lg bg-white py-2.5 text-red-700" onClick={() => removeTrip(it.trip_id, it.passengers)}>
                  Eliminar
                </button>
              </div>
            </div>
          ))}
          {error && <p className="text-center text-sm text-red-600">{error}</p>}
          <WhatsAppButton customerId={d.customer_id} name={d.name} phone={d.phone} lines={d.items} />
          <button className="btn btn-dark" disabled={pay.isPending} onClick={payAll}>
            Cobrar todo · {formatCents(d.total_cents)}
          </button>
        </div>
      )}
    </li>
  )
}

export default function Dashboard() {
  const { data, isLoading, error } = useDashboard()

  return (
    <div className="space-y-4">
      {isLoading && <p className="py-6 text-center text-gray-500">Cargando…</p>}
      {error && <p className="py-6 text-center text-red-600">{(error as Error).message}</p>}

      {data && (
        <>
          <div className="rounded-2xl bg-taxi p-5">
            <div className="text-sm font-bold uppercase tracking-wide">Por cobrar</div>
            <div className="text-4xl font-extrabold">{formatCents(data.pending_cents)}</div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Cobrado hoy" value={formatCents(data.today_cents)} />
            <Stat label="Esta semana" value={formatCents(data.week_cents)} />
            <Stat label="Este mes" value={formatCents(data.month_cents)} />
            <Stat label="Viajes del mes" value={String(data.month_trips)} dark />
          </div>

          <h2 className="px-1 pt-1 text-lg font-extrabold">Por cobrar por cliente</h2>
          {data.debtors.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-center text-gray-500">🎉 Nadie debe nada.</p>
          ) : (
            <ul className="space-y-2">
              {data.debtors.map((d) => (
                <DebtorCard key={d.customer_id} d={d} />
              ))}
            </ul>
          )}
        </>
      )}

      <WhoLegend />
      <div className="sticky bottom-0 pt-2">
        <Link to="/viajes/nuevo" className="btn btn-primary block text-center shadow-lg">+ Nuevo viaje</Link>
      </div>
    </div>
  )
}
