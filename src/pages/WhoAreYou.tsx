import { useSession } from '../lib/session'
import { useSettings, whoCode } from '../lib/settings'

export default function WhoAreYou() {
  const { setWho } = useSession()
  const { data, isLoading, error, refetch } = useSettings()
  return (
    <div className="mx-auto flex h-full max-w-md flex-col justify-center bg-ink px-6">
      <h1 className="mb-8 text-center text-3xl font-extrabold text-taxi">¿Quién eres?</h1>
      {isLoading && <p className="text-center text-silver">Cargando…</p>}
      {error && (
        <div className="text-center text-red-400">
          No se pudo cargar. ¿Ejecutaste el SQL en Supabase?
          <button className="btn btn-ghost mt-4" onClick={() => refetch()}>Reintentar</button>
        </div>
      )}
      <div className="space-y-4">
        {data?.partner_names.map((n) => (
          <button key={n} className="btn btn-primary" onClick={() => setWho(n)}>
            {n} <span className="ml-1 rounded-md bg-ink px-2 py-0.5 text-sm text-taxi">{whoCode(data, n)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
