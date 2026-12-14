import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export type Settings = {
  id: boolean
  partner_names: string[]
  default_salida_cents: number
  default_ingreso_cents: number
  default_libre_cents: number
  default_otro_cents: number
  whatsapp_template: string
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings') })
}
