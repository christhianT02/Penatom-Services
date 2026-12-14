import { Link } from 'react-router-dom'
import { formatCents, formatDate } from '../lib/format'
import { tripTitle, useTrips } from '../lib/trips'

/** Pantalla de inicio provisional (el dashboard completo llega en la Fase 4). */
export default function Home() {
  const { data, isLoading, error } = useTrips(30)
  return (
    <div className="space-y-3">
      <h1 className="px-1 text-xl font-extrabold">Viajes recientes</h1>
      {isLoading && <p className="py-6 text-center text-gray-500">Cargando…</p>}
      {error && <p className="py-6 text-center text-red-600">{(error as Error).message}</p>}
      {data?.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-gray-500">Aún no hay viajes. Registra el primero 👇</p>}
      <ul className="space-y-2">
        {data?.map((t) => (
          <li key={t.id}>
            <Link to={`/viajes/${t.id}/editar`} className="block rounded-2xl bg-white p-4 active:scale-[.99]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold">{tripTitle(t)}</div>
                  <div className="text-sm text-gray-500">{formatDate(t.trip_date)}{t.trip_time ? ` ${t.trip_time}` : ''}</div>
                </div>
                <div className="text-lg font-extrabold">{formatCents(t.total_cents)}</div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {t.passengers.map((p) => (
                  <span key={p.id} className={`rounded-full px-2.5 py-1 text-xs font-bold ${p.status === 'pagado' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'}`}>
                    {p.name} {formatCents(p.share_cents)}
                  </span>
                ))}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-0 pt-2">
        <Link to="/viajes/nuevo" className="btn btn-primary block text-center shadow-lg">+ Nuevo viaje</Link>
      </div>
    </div>
  )
}
