import { Navigate, Route, Routes } from 'react-router-dom'
import { useSession } from './lib/session'
import { useSettings } from './lib/settings'
import { useEffect } from 'react'
import Login from './pages/Login'
import WhoAreYou from './pages/WhoAreYou'
import Layout from './components/Layout'
import SettingsPage from './pages/SettingsPage'
import Customers from './pages/Customers'
import CustomerDetail from './pages/CustomerDetail'
import Dashboard from './pages/Dashboard'
import History from './pages/History'
import TripForm from './pages/TripForm'

function Authed() {
  const { who, setWho } = useSession()
  const { data: settings } = useSettings()
  // Si un socio fue renombrado o quitado en Ajustes, este celular vuelve a preguntar "¿Quién eres?"
  useEffect(() => {
    if (who && settings && !settings.partner_names.includes(who)) setWho(null)
  }, [who, settings, setWho])
  if (!who) return <WhoAreYou />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="viajes/nuevo" element={<TripForm />} />
        <Route path="viajes/:id/editar" element={<TripForm />} />
        <Route path="historial" element={<History />} />
        <Route path="clientes" element={<Customers />} />
        <Route path="clientes/:id" element={<CustomerDetail />} />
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
