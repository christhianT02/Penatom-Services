import { NavLink, Outlet } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Inicio', icon: '🏠', end: true },
  { to: '/historial', label: 'Historial', icon: '🧾' },
  { to: '/clientes', label: 'Clientes', icon: '👥' },
  { to: '/ajustes', label: 'Ajustes', icon: '⚙️' },
]

export default function Layout() {
  return (
    <div className="mx-auto flex h-full max-w-md flex-col bg-silver-2">
      <header className="bg-ink px-5 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] text-taxi">
        <div className="text-xl font-extrabold tracking-tight">🚕 PeñaTom Service</div>
      </header>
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
