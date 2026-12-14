import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError, getToken, setToken } from './api'

const WHO_KEY = 'penatom-who'
const USER_KEY = 'penatom-user'

type Ctx = {
  authed: boolean
  username: string
  who: string | null
  setWho: (n: string | null) => void
  login: (username: string, pin: string) => Promise<{ error?: string; retryAfterSec?: number }>
  logout: () => void
  changePin: (current: string, next: string) => Promise<{ error?: string }>
}
const SessionCtx = createContext<Ctx>(null as never)
export const useSession = () => useContext(SessionCtx)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState(() => Boolean(getToken()))
  const [username, setUsername] = useState(() => localStorage.getItem(USER_KEY) ?? '')
  const [who, setWhoState] = useState<string | null>(() => localStorage.getItem(WHO_KEY))

  const logout = useCallback(() => {
    setToken(null)
    localStorage.removeItem(WHO_KEY)
    setWhoState(null)
    setAuthed(false)
  }, [])

  useEffect(() => {
    window.addEventListener('penatom-unauthorized', logout)
    return () => window.removeEventListener('penatom-unauthorized', logout)
  }, [logout])

  const setWho = (n: string | null) => {
    if (n) localStorage.setItem(WHO_KEY, n)
    else localStorage.removeItem(WHO_KEY)
    setWhoState(n)
  }

  async function login(user: string, pin: string) {
    try {
      const r = await api<{ token: string; username: string }>('/login', { body: { username: user, pin } })
      setToken(r.token)
      localStorage.setItem(USER_KEY, r.username)
      setUsername(r.username)
      setAuthed(true)
      return {}
    } catch (e) {
      const ae = e as ApiError
      return { error: ae.message, retryAfterSec: ae.data?.retryAfterSec as number | undefined }
    }
  }

  async function changePin(currentPin: string, newPin: string) {
    try {
      const r = await api<{ token: string }>('/change-pin', { body: { currentPin, newPin } })
      setToken(r.token)
      return {}
    } catch (e) {
      return { error: (e as Error).message }
    }
  }

  return (
    <SessionCtx.Provider value={{ authed, username, who, setWho, login, logout, changePin }}>
      {children}
    </SessionCtx.Provider>
  )
}
