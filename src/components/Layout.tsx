import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useSession } from '../lib/session'
import { useSettings, whoCode } from '../lib/settings'

const tabs = [
  { to: '/', label: 'Inicio', icon: '🏠', end: true },
  { to: '/historial', label: 'Historial', icon: '🧾' },
  { to: '/clientes', label: 'Clientes', icon: '👥' },
  { to: '/ajustes', label: 'Ajustes', icon: '⚙️' },
]

function useOnline() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const up = () => setOn(true)
    const down = () => setOn(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return on
}

export default function Layout() {
  const online = useOnline()
  const { who } = useSession()
  const { data: settings } = useSettings()
  return (
    <div className="mx-auto flex h-full max-w-md flex-col bg-silver-2">
      <header className="bg-ink px-5 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] text-taxi">
        <div className="flex items-center justify-between">
          <div className="text-xl font-extrabold tracking-tight">🚕 PeñaTom Service</div>
          {who && (
            <span className="rounded-md bg-taxi px-2 py-1 text-xs font-extrabold tracking-wide text-ink" title={`Sesión de ${who}`}>
              {whoCode(settings, who)}
            </span>
          )}
        </div>
      </header>
      {!online && (
        <div className="bg-red-600 px-4 py-2 text-center text-sm font-bold text-white">
          Sin conexión: no se puede registrar ni cobrar hasta que vuelva el internet.
        </div>
      )}
      <main className="flex-1 overflow-y-auto p-4">
        <Outlet />
      </main>
      <nav className="grid grid-cols-4 bg-ink pb-[env(safe-area-inset-bottom)]">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `flex flex-col items-center py-2.5 text-xs font-semibold ${isActive ? 'text-taxi' : 'text-silver'}`
            }
          >
            <span className="text-xl">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
