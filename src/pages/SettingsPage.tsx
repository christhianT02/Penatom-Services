import { useState } from 'react'
import { changePin, signOut } from '../lib/auth'
import { useSession } from '../lib/session'
import { useSettings } from '../lib/settings'

export default function SettingsPage() {
  const { who, setWho, session } = useSession()
  const { data } = useSettings()
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState('')
  const username = session?.user.email?.split('@')[0] ?? ''

  async function doChange() {
    const r = await changePin(username, cur, next)
    setMsg(r.error ?? 'PIN cambiado ✅')
    if (!r.error) { setCur(''); setNext('') }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4">
        <div className="text-sm text-gray-500">Este celular es de</div>
        <div className="text-xl font-extrabold">{who}</div>
        {data && data.partner_names.length > 1 && (
          <button className="btn btn-ghost mt-3" onClick={() => setWho(null)}>Cambiar de persona</button>
        )}
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-4">
        <h2 className="text-lg font-extrabold">Cambiar PIN</h2>
        <input className="input" type="password" inputMode="numeric" maxLength={6} placeholder="PIN actual"
          value={cur} onChange={(e) => setCur(e.target.value.replace(/\D/g, ''))} />
        <input className="input" type="password" inputMode="numeric" maxLength={6} placeholder="PIN nuevo (6 dígitos)"
          value={next} onChange={(e) => setNext(e.target.value.replace(/\D/g, ''))} />
        {msg && <p className="text-center">{msg}</p>}
        <button className="btn btn-dark" disabled={cur.length !== 6 || next.length !== 6} onClick={doChange}>
          Cambiar PIN
        </button>
      </section>

      <button
        className="btn btn-ghost"
        onClick={async () => { setWho(null); await signOut() }}
      >
        Cerrar sesión
      </button>
      <p className="text-center text-xs text-gray-500">El resto de ajustes llega en la Fase 6.</p>
    </div>
  )
}
