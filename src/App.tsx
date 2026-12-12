import { Navigate, Route, Routes } from 'react-router-dom'
import { configured } from './lib/supabase'
import { useSession } from './lib/session'
import { useRealtimeSync } from './lib/settings'
import Login from './pages/Login'
import WhoAreYou from './pages/WhoAreYou'
import Layout from './components/Layout'
import Placeholder from './pages/Placeholder'
import SettingsPage from './pages/SettingsPage'

function Authed() {
  const { who } = useSession()
  useRealtimeSync()
  if (!who) return <WhoAreYou />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Placeholder title="Inicio" phase="Fase 4" />} />
        <Route path="historial" element={<Placeholder title="Historial" phase="Fase 4" />} />
        <Route path="clientes" element={<Placeholder title="Clientes" phase="Fase 2" />} />
        <Route path="ajustes" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  const { session, loading } = useSession()
  if (!configured) {
    return (
      <div className="p-6 text-lg">
        <b>Falta configurar Supabase.</b> Define <code>VITE_SUPABASE_URL</code> y{' '}
        <code>VITE_SUPABASE_ANON_KEY</code> (ver <code>.env.example</code>).
      </div>
    )
  }
  if (loading) return <div className="grid h-full place-items-center text-lg">Cargando…</div>
  return session ? <Authed /> : <Login />
}
