/**
 * Reparte `total` centavos entre `n` personas en partes iguales.
 * Los centavos sobrantes se suman de a 1 a los primeros pasajeros,
 * de modo que la suma siempre da exactamente el total.
 * Ej.: 1000 entre 3 -> [334, 333, 333]
 */
export function splitCents(total: number, n: number): number[] {
  if (n <= 0) return []
  const base = Math.floor(total / n)
  const rest = total - base * n
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0))
}
