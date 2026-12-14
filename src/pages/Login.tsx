import { useEffect, useState, type FormEvent } from 'react'
import { useSession } from '../lib/session'

export default function Login() {
  const { login } = useSession()
  const [user, setUser] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [lockMs, setLockMs] = useState(0)

  useEffect(() => {
    if (lockMs <= 0) return
    const t = setInterval(() => setLockMs((m) => Math.max(0, m - 1000)), 1000)
    return () => clearInterval(t)
  }, [lockMs])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const r = await login(user, pin)
    setBusy(false)
    if (r.error) {
      setError(r.error)
      setPin('')
      if (r.retryAfterSec) setLockMs(r.retryAfterSec * 1000)
    }
  }

  const locked = lockMs > 0
  const mm = Math.floor(lockMs / 60000)
  const ss = String(Math.floor((lockMs % 60000) / 1000)).padStart(2, '0')

  return (
    <div className="mx-auto flex h-full max-w-md flex-col justify-center bg-ink px-6">
      <img src="/icon.svg" alt="" className="mx-auto mb-4 h-24 w-24 rounded-3xl" />
      <h1 className="mb-1 text-center text-3xl font-extrabold text-taxi">PeñaTom Service</h1>
      <p className="mb-8 text-center text-silver">Inicia sesión</p>
      <form onSubmit={submit} className="space-y-4">
        <input
          className="input"
          placeholder="Usuario"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="username"
          value={user}
          onChange={(e) => setUser(e.target.value)}
        />
        <input
          className="input tracking-[0.5em]"
          placeholder="PIN (6 dígitos)"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        />
        {locked && (
          <p className="rounded-xl bg-red-950 p-3 text-center text-red-300">
            Bloqueado por intentos fallidos. Reintenta en {mm}:{ss}
          </p>
        )}
        {error && !locked && <p className="text-center text-red-400">{error}</p>}
        <button className="btn btn-primary" disabled={busy || locked}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
