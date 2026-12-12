import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

const WHO_KEY = 'penatom-who'

type Ctx = {
  session: Session | null
  loading: boolean
  who: string | null
  setWho: (n: string | null) => void
}
const SessionCtx = createContext<Ctx>(null as never)
export const useSession = () => useContext(SessionCtx)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [who, setWhoState] = useState<string | null>(() => localStorage.getItem(WHO_KEY))

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const setWho = (n: string | null) => {
    if (n) localStorage.setItem(WHO_KEY, n)
    else localStorage.removeItem(WHO_KEY)
    setWhoState(n)
  }
  return <SessionCtx.Provider value={{ session, loading, who, setWho }}>{children}</SessionCtx.Provider>
}
