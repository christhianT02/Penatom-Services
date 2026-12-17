import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

export type Customer = {
  id: string
  name: string
  phone: string | null
  note: string | null
  active: boolean
  created_at: string
  pending_cents: number
  paid_cents: number
  pending_trips: number
}
export type CustomerTrip = {
  id: string
  status: 'pendiente' | 'pagado'
  share_cents: number
  paid_at: string | null
  paid_by: string | null
  trip_id: string
  trip_date: string
  trip_time: string | null
  reason: 'salida' | 'ingreso' | 'libre' | 'otro'
  custom_reason: string | null
  total_cents: number
  created_by: string
  passengers: number
}
export type CustomerInput = { name: string; phone?: string; note?: string; active?: boolean }

export const useCustomers = (q: string, all: boolean) =>
  useQuery({
    queryKey: ['customers', q, all],
    queryFn: () => api<Customer[]>(`/customers?q=${encodeURIComponent(q)}&all=${all ? 1 : 0}`),
    placeholderData: (prev) => prev,
  })

export const useCustomer = (id: string) =>
  useQuery({
    queryKey: ['customer', id],
    queryFn: () => api<{ customer: Customer; trips: CustomerTrip[] }>(`/customers/${id}`),
  })

export function useSaveCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: Partial<CustomerInput> }) =>
      id
        ? api<Customer>(`/customers/${id}`, { method: 'PATCH', body: data })
        : api<Customer>('/customers', { method: 'POST', body: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] })
      qc.invalidateQueries({ queryKey: ['customer'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
