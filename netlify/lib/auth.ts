import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/** minúsculas, sin tildes, "ñ" -> "n", sin espacios ni símbolos raros */
export function normalizeUsername(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9._-]/g, '')
}

export const isValidPin = (pin: unknown): pin is string => typeof pin === 'string' && /^\d{6}$/.test(pin)

export function hashPin(pin: string): string {
  const salt = randomBytes(16)
  const hash = scryptSync(pin, salt, 32)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

export function verifyPin(pin: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':')
  if (!saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = scryptSync(pin, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(actual, expected)
}

// ---- Token de sesión firmado (HMAC-SHA256) ----
const TOKEN_DAYS = 180
export type TokenPayload = { u: string; v: number; exp: number }

function secret(): string {
  const s = Netlify.env.get('SESSION_SECRET')
  if (!s || s.length < 16) throw new Error('Falta la variable SESSION_SECRET (mínimo 16 caracteres).')
  return s
}
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url')
const sign = (data: string) => createHmac('sha256', secret()).update(data).digest('base64url')

export function createToken(username: string, ver: number): string {
  const payload: TokenPayload = { u: username, v: ver, exp: Date.now() + TOKEN_DAYS * 86_400_000 }
  const body = b64(JSON.stringify(payload))
  return `${body}.${sign(body)}`
}

export function readToken(token: string): TokenPayload | null {
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  const expected = sign(body)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString()) as TokenPayload
    return p.exp > Date.now() ? p : null
  } catch {
    return null
  }
}
