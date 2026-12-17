import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { Reason } from './trips'

export type DebtItem = {
  id: string
  trip_id: string
  trip_date: string
  trip_time: string | null
  reason: Reason
  custom_reason: string | null
  share_cents: number
  total_cents: number
  passengers: number
  created_by: string
}
export type Debtor = {
  customer_id: string
  name: string
  phone: string | null
  total_cents: number
  count: number
  items: DebtItem[]
}
export type Dashboard = {
  pending_cents: number
  today_cents: number
  week_cents: number
  month_cents: number
  month_trips: number
  debtors: Debtor[]
}

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard') })

export function usePay() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { actor: string; passenger_ids?: string[]; customer_id?: string }) =>
      api<{ paid: number; total_cents: number }>('/payments', { body: b }),
    // Espera a que los datos se refresquen: el botón queda ocupado hasta que la pantalla ya está al día.
    onSuccess: () =>
      Promise.all(['dashboard', 'trips', 'trip', 'customers', 'customer'].map((k) => qc.invalidateQueries({ queryKey: [k] }))),
  })
}
