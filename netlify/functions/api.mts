import type { Config } from '@netlify/functions'
import { db } from '../lib/db.ts'
import { customersRoute } from '../lib/customers.ts'
import { tripsRoute } from '../lib/trips.ts'
import { dashboardRoute } from '../lib/dashboard.ts'
import {
  createToken, hashPin, isValidPin, normalizeUsername, readToken, verifyPin,
  type TokenPayload,
} from '../lib/auth.ts'

const MAX_FAILS = 5
const LOCK_MINUTES = 15

const json = (data: unknown, status = 200) => Response.json(data, { status })
const err = (message: string, status = 400, extra: object = {}) => json({ error: message, ...extra }, status)

type AuthRow = { username: string; pin_hash: string; ver: number; fails: number; locked_until: string | null }

async function getAuthRow(): Promise<AuthRow | null> {
  const [row] = await db.sql<AuthRow>`SELECT username, pin_hash, ver, fails, locked_until FROM app_auth`
  if (row) return row
  // Primera vez: crear la cuenta a partir de las variables INITIAL_USERNAME / INITIAL_PIN
  const u = normalizeUsername(Netlify.env.get('INITIAL_USERNAME') ?? '')
  const p = Netlify.env.get('INITIAL_PIN') ?? ''
  if (!u || !isValidPin(p)) return null
  await db.sql`INSERT INTO app_auth (username, pin_hash) VALUES (${u}, ${hashPin(p)}) ON CONFLICT DO NOTHING`
  const [created] = await db.sql<AuthRow>`SELECT username, pin_hash, ver, fails, locked_until FROM app_auth`
  return created ?? null
}

async function authenticate(req: Request): Promise<TokenPayload | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '')
  const p = token ? readToken(token) : null
  if (!p) return null
  const row = await getAuthRow()
  return row && row.username === p.u && row.ver === p.v ? p : null
}

async function login(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { username?: string; pin?: string }
  const row = await getAuthRow()
  if (!row) return err('La cuenta no está configurada (faltan INITIAL_USERNAME / INITIAL_PIN).', 503)

  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    const retryAfterSec = Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 1000)
    return err('Demasiados intentos. Intenta más tarde.', 429, { retryAfterSec })
  }
  if (!isValidPin(body.pin)) return err('El PIN son 6 dígitos.')

  const ok = normalizeUsername(body.username ?? '') === row.username && verifyPin(body.pin, row.pin_hash)
  if (!ok) {
    const fails = row.fails + 1
    if (fails >= MAX_FAILS) {
      await db.sql`UPDATE app_auth SET fails = 0, locked_until = now() + make_interval(mins => ${LOCK_MINUTES})`
      return err(`Demasiados intentos. Bloqueado ${LOCK_MINUTES} minutos.`, 429, { retryAfterSec: LOCK_MINUTES * 60 })
    }
    await db.sql`UPDATE app_auth SET fails = ${fails}`
    const left = MAX_FAILS - fails
    return err(`Usuario o PIN incorrecto. Te quedan ${left} intento${left === 1 ? '' : 's'}.`, 401)
  }
  await db.sql`UPDATE app_auth SET fails = 0, locked_until = NULL`
  return json({ token: createToken(row.username, row.ver), username: row.username })
}

async function changePin(req: Request, session: TokenPayload) {
  const body = (await req.json().catch(() => ({}))) as { currentPin?: string; newPin?: string }
  if (!isValidPin(body.newPin)) return err('El nuevo PIN debe tener 6 dígitos.')
  const row = await getAuthRow()
  if (!row || !isValidPin(body.currentPin) || !verifyPin(body.currentPin, row.pin_hash)) {
    return err('El PIN actual es incorrecto.', 403)
  }
  const [upd] = await db.sql<{ ver: number }>`
    UPDATE app_auth SET pin_hash = ${hashPin(body.newPin)}, ver = ver + 1 RETURNING ver`
  // Se emite un token nuevo para este celular; los demás deberán entrar con el PIN nuevo.
  return json({ token: createToken(session.u, upd.ver) })
}

async function getSettings() {
  await db.sql`INSERT INTO settings (id) VALUES (true) ON CONFLICT DO NOTHING`
  const [s] = await db.sql`SELECT * FROM settings`
  return json(s)
}

export default async (req: Request) => {
  const url = new URL(req.url)
  const path = url.pathname.replace(/^\/api/, '') || '/'
  try {
    if (path === '/login' && req.method === 'POST') return await login(req)

    const session = await authenticate(req)
    if (!session) return err('Sesión no válida', 401)

    if (path === '/me' && req.method === 'GET') return json({ username: session.u })
    if (path === '/change-pin' && req.method === 'POST') return await changePin(req, session)
    if (path === '/settings' && req.method === 'GET') return await getSettings()

    const r = (await customersRoute(req, path)) ?? (await tripsRoute(req, path)) ?? (await dashboardRoute(req, path))
    if (r) return r

    return err('No encontrado', 404)
  } catch (e) {
    console.error(e)
    return err(e instanceof Error ? e.message : 'Error del servidor', 500)
  }
}

export const config: Config = { path: '/api/*' }
