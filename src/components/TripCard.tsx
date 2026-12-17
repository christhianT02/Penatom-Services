import { Link } from 'react-router-dom'
import { formatCents, formatDate } from '../lib/format'
import { tripTitle, type Trip } from '../lib/trips'
import WhoTag from './WhoTag'

/** Tarjeta de un viaje con sus pasajeros y el estado de pago de cada uno. */
export default function TripCard({ t }: { t: Trip }) {
  return (
    <Link to={`/viajes/${t.id}/editar`} className="block rounded-2xl bg-white p-4 active:scale-[.99]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-bold">{tripTitle(t)}</div>
          <div className="text-sm text-gray-500">
            {formatDate(t.trip_date)}
            {t.trip_time ? ` ${t.trip_time}` : ''}
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-extrabold">{formatCents(t.total_cents)}</div>
          <WhoTag name={t.created_by} label="Registró" />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {t.passengers.map((p) => (
          <span
            key={p.id}
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${p.status === 'pagado' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'}`}
          >
            {p.name} {formatCents(p.share_cents)}
            {p.status === 'pagado' && p.paid_by && <span className="ml-1.5"><WhoTag name={p.paid_by} label="cobró" /></span>}
          </span>
        ))}
      </div>
      {t.note && <div className="mt-2 text-sm text-gray-500">📝 {t.note}</div>}
    </Link>
  )
}
