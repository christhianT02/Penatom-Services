/** Montos: siempre centavos enteros. */
export const formatCents = (c: number) => `$${(c / 100).toFixed(2)}`

/** "3", "3.5", "3,50" -> centavos; null si no es válido */
export function parseMoney(input: string): number | null {
  const s = input.trim().replace('$', '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const [i, d = ''] = s.split('.')
  return Number(i) * 100 + Number(d.padEnd(2, '0'))
}

/** "2026-12-05" -> "05/12/2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

/** Teléfono de Ecuador -> "593XXXXXXXXX" (para wa.me); null si no se puede */
export function waPhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('593')) return d.length >= 11 ? d : null
  if (d.startsWith('0')) d = d.slice(1)
  return d.length === 9 ? `593${d}` : null
}

export const REASON_LABEL: Record<string, string> = {
  salida: 'Salida de jornada',
  ingreso: 'Ingreso de jornada',
  libre: 'Alquiler libre',
  otro: 'Otro',
}
