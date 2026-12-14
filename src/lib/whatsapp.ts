import { formatCents, waPhone } from './format'
import { REASON_NAMES, type Reason } from './trips'

export const DEFAULT_TEMPLATE =
  'Hola {nombre} 👋, te saluda PeñaTom Service 🚕.\nTe recordamos que tienes valores pendientes:\n{detalle}\nTotal pendiente: {total}\n¡Gracias por tu preferencia!'

export type DebtLine = { trip_date: string; reason: Reason; custom_reason: string | null; share_cents: number }

/** "2026-12-05" -> "05/12" (con año solo si no es el año actual) */
function shortDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  const thisYear = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' }).slice(0, 4)
  return y === thisYear ? `${d}/${m}` : `${d}/${m}/${y}`
}

/**
 * Arma el mensaje reemplazando {nombre}, {detalle} y {total}.
 * El detalle lleva una línea por viaje con la parte que le toca a esa persona.
 */
export function buildMessage(template: string, name: string, lines: DebtLine[]): string {
  const sorted = [...lines].sort((a, b) => a.trip_date.localeCompare(b.trip_date))
  const detalle = sorted
    .map((l) => `• ${shortDate(l.trip_date)} – ${l.reason === 'otro' && l.custom_reason ? l.custom_reason : REASON_NAMES[l.reason]} – ${formatCents(l.share_cents)}`)
    .join('\n')
  const total = formatCents(lines.reduce((a, l) => a + l.share_cents, 0))
  const first = name.trim().split(/\s+/)[0] ?? name
  return template.replaceAll('{nombre}', first).replaceAll('{detalle}', detalle).replaceAll('{total}', total)
}

/** Enlace wa.me con el mensaje listo, o null si el teléfono no sirve. */
export function waLink(phone: string | null | undefined, message: string): string | null {
  const p = waPhone(phone)
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(message)}` : null
}
