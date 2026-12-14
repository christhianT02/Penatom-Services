import { Navigate, Route, Routes } from 'react-router-dom'
import { useSession } from './lib/session'
import Login from './pages/Login'
import WhoAreYou from './pages/WhoAreYou'
import Layout from './components/Layout'
import Placeholder from './pages/Placeholder'
import SettingsPage from './pages/SettingsPage'

function Authed() {
  const { who } = useSession()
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
  const { authed } = useSession()
  return authed ? <Authed /> : <Login />
}
