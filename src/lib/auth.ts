import { supabase } from './supabase'

const DOMAIN = 'penatom.local'
// Supabase exige >= 6 caracteres; el PIN (6 dígitos) se amplía internamente.
const PIN_SUFFIX = '#PenaTom'

/** minúsculas, sin tildes, "ñ" -> "n", sin espacios ni símbolos raros */
export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9._-]/g, '')
}
export const usernameToEmail = (u: string) => `${normalizeUsername(u)}@${DOMAIN}`
export const pinToPassword = (pin: string) => `${pin}${PIN_SUFFIX}`
export const isValidPin = (pin: string) => /^\d{6}$/.test(pin)

// ---- Bloqueo por intentos fallidos (guardado en el dispositivo) ----
const LOCK_KEY = 'penatom-lock'
const MAX_ATTEMPTS = 5
const LOCK_MINUTES = 15
type LockState = { fails: number; until: number }

function readLock(): LockState {
  try {
    return JSON.parse(localStorage.getItem(LOCK_KEY) ?? '') as LockState
  } catch {
    return { fails: 0, until: 0 }
  }
}
export function lockRemainingMs(): number {
  return Math.max(0, readLock().until - Date.now())
}
function registerFail() {
  const s = readLock()
  const fails = s.fails + 1
  const next: LockState =
    fails >= MAX_ATTEMPTS
      ? { fails: 0, until: Date.now() + LOCK_MINUTES * 60_000 }
      : { fails, until: 0 }
  localStorage.setItem(LOCK_KEY, JSON.stringify(next))
  return MAX_ATTEMPTS - fails
}
const clearLock = () => localStorage.removeItem(LOCK_KEY)

export async function signIn(username: string, pin: string): Promise<{ error?: string }> {
  if (lockRemainingMs() > 0) {
    return { error: `Demasiados intentos. Espera ${Math.ceil(lockRemainingMs() / 60000)} min.` }
  }
  if (!normalizeUsername(username)) return { error: 'Escribe tu usuario.' }
  if (!isValidPin(pin)) return { error: 'El PIN son 6 dígitos.' }
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password: pinToPassword(pin),
  })
  if (error) {
    if (/fetch|network/i.test(error.message)) return { error: 'Sin conexión. Intenta de nuevo.' }
    const left = registerFail()
    return {
      error:
        left > 0
          ? `Usuario o PIN incorrecto. Te quedan ${left} intento${left === 1 ? '' : 's'}.`
          : `Demasiados intentos. Bloqueado ${LOCK_MINUTES} minutos.`,
    }
  }
  clearLock()
  return {}
}

export async function changePin(
  username: string,
  currentPin: string,
  newPin: string,
): Promise<{ error?: string }> {
  if (!isValidPin(newPin)) return { error: 'El nuevo PIN debe tener 6 dígitos.' }
  const { error: e1 } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password: pinToPassword(currentPin),
  })
  if (e1) return { error: 'El PIN actual es incorrecto.' }
  const { error } = await supabase.auth.updateUser({ password: pinToPassword(newPin) })
  return error ? { error: 'No se pudo cambiar el PIN.' } : {}
}

export const signOut = () => supabase.auth.signOut()
