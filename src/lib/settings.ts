import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

export type Settings = {
  id: boolean
  partner_names: string[]
  partner_codes: string[]
  default_salida_cents: number
  default_ingreso_cents: number
  default_libre_cents: number
  default_otro_cents: number
  whatsapp_template: string
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings') })
}

export function useSaveSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<Omit<Settings, 'id'>>) => api<Settings>('/settings', { method: 'PATCH', body: patch }),
    onSuccess: (s) => qc.setQueryData(['settings'], s),
  })
}

/** Código de un socio (ej. "2JTO"). Si el nombre ya no está en la lista (fue renombrado), se usan sus iniciales. */
export function whoCode(s: Settings | undefined, name: string): string {
  const i = s ? s.partner_names.indexOf(name) : -1
  if (s && i >= 0 && s.partner_codes?.[i]) return s.partner_codes[i]
  return (
    name
      .trim()
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 3) || '?'
  )
}
