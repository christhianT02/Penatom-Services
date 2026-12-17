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

type AuthRow = { username: string; pin_hash: string; ver: number; fails: number; locked_until: string | null; reset_id: string | null }

async function getAuthRow(): Promise<AuthRow | null> {
  let [row] = await db.sql<AuthRow>`SELECT username, pin_hash, ver, fails, locked_until, reset_id FROM app_auth`
  if (!row) {
    // Primera vez: crear la cuenta a partir de las variables INITIAL_USERNAME / INITIAL_PIN
    const u = normalizeUsername(Netlify.env.get('INITIAL_USERNAME') ?? '')
    const p = Netlify.env.get('INITIAL_PIN') ?? ''
    if (!u || !isValidPin(p)) return null
    await db.sql`INSERT INTO app_auth (username, pin_hash) VALUES (${u}, ${hashPin(p)}) ON CONFLICT DO NOTHING`
    ;[row] = await db.sql<AuthRow>`SELECT username, pin_hash, ver, fails, locked_until, reset_id FROM app_auth`
    if (!row) return null
  }
  // Recuperación de PIN olvidado: si en Netlify se definen RESET_PIN y RESET_ID (un texto nuevo cada vez),
  // el PIN se restablece una sola vez por cada RESET_ID distinto, y se quita cualquier bloqueo.
  const resetPin = Netlify.env.get('RESET_PIN') ?? ''
  const resetId = (Netlify.env.get('RESET_ID') ?? '').trim()
  if (resetId && isValidPin(resetPin) && row.reset_id !== resetId) {
    ;[row] = await db.sql<AuthRow>`
      UPDATE app_auth SET pin_hash = ${hashPin(resetPin)}, ver = ver + 1, fails = 0, locked_until = NULL, reset_id = ${resetId}
      RETURNING username, pin_hash, ver, fails, locked_until, reset_id`
  }
  return row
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

async function patchSettings(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const cents = (v: unknown) => (v === undefined ? null : v)
  const names = b.partner_names
  if (names !== undefined) {
    if (!Array.isArray(names) || names.length < 1 || names.length > 6 || names.some((n) => typeof n !== 'string' || !n.trim() || n.length > 60)) {
      return err('Los nombres de los socios no son válidos.')
    }
  }
  // Códigos de los socios (ej. 2JTO): mismo orden y cantidad que los nombres, únicos, de 2 a 6 letras/números.
  const codes = b.partner_codes
  if (codes !== undefined || names !== undefined) {
    if (!Array.isArray(codes) || !Array.isArray(names) || codes.length !== names.length) {
      return err('Cada socio necesita un código.')
    }
    const norm = codes.map((c) => (typeof c === 'string' ? c.trim().toUpperCase() : ''))
    if (norm.some((c) => !/^[A-Z0-9]{2,6}$/.test(c))) return err('Los códigos deben tener de 2 a 6 letras o números.')
    if (new Set(norm).size !== norm.length) return err('Los códigos no pueden repetirse.')
    b.partner_codes = norm
  }
  const tpl = b.whatsapp_template
  if (tpl !== undefined && (typeof tpl !== 'string' || !tpl.trim() || tpl.length > 2000)) return err('La plantilla no es válida.')
  const keys = ['default_salida_cents', 'default_ingreso_cents', 'default_libre_cents', 'default_otro_cents'] as const
  for (const k of keys) {
    const v = b[k]
    if (v !== undefined && !(Number.isInteger(v) && (v as number) >= 0 && (v as number) < 10_000_000)) return err('Un valor por defecto no es válido.')
  }
  await db.sql`INSERT INTO settings (id) VALUES (true) ON CONFLICT DO NOTHING`
  const r = await db.pool.query(
    `UPDATE settings SET
       partner_names = coalesce($1::text[], partner_names),
       default_salida_cents = coalesce($2::int, default_salida_cents),
       default_ingreso_cents = coalesce($3::int, default_ingreso_cents),
       default_libre_cents = coalesce($4::int, default_libre_cents),
       default_otro_cents = coalesce($5::int, default_otro_cents),
       whatsapp_template = coalesce($6::text, whatsapp_template),
       partner_codes = coalesce($7::text[], partner_codes)
     RETURNING *`,
    [
      names === undefined ? null : (names as string[]).map((n) => n.trim()),
      cents(b.default_salida_cents), cents(b.default_ingreso_cents), cents(b.default_libre_cents), cents(b.default_otro_cents),
      tpl === undefined ? null : (tpl as string),
      b.partner_codes ?? null,
    ],
  )
  return json(r.rows[0])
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
    if (path === '/settings' && req.method === 'PATCH') return await patchSettings(req)

    const r = (await customersRoute(req, path)) ?? (await tripsRoute(req, path)) ?? (await dashboardRoute(req, path))
    if (r) return r

    return err('No encontrado', 404)
  } catch (e) {
    console.error(e)
    return err(e instanceof Error ? e.message : 'Error del servidor', 500)
  }
}

export const config: Config = { path: '/api/*' }
