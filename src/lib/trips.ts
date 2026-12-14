import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

export type Reason = 'salida' | 'ingreso' | 'libre' | 'otro'
export type PayStatus = 'pendiente' | 'pagado'

export type TripPassenger = {
  id: string
  customer_id: string
  name: string
  share_cents: number
  status: PayStatus
  paid_at: string | null
  paid_by: string | null
}
export type Trip = {
  id: string
  trip_date: string
  trip_time: string | null
  reason: Reason
  custom_reason: string | null
  total_cents: number
  note: string | null
  created_by: string
  linked_trip_id: string | null
  created_at: string
  passengers: TripPassenger[]
}
export type TripInput = {
  trip_date: string
  trip_time: string | null
  reason: Reason
  custom_reason: string | null
  total_cents: number
  note: string | null
  actor: string
  linked_trip_id?: string | null
  passengers: { customer_id: string; share_cents: number; status: PayStatus }[]
}
export type CustomReason = { id: string; name: string; default_cents: number }

export const tripTitle = (t: Pick<Trip, 'reason' | 'custom_reason'>) =>
  t.reason === 'otro' && t.custom_reason ? t.custom_reason : REASON_NAMES[t.reason]

export const REASON_NAMES: Record<Reason, string> = {
  salida: 'Salida de jornada',
  ingreso: 'Ingreso de jornada',
  libre: 'Alquiler libre',
  otro: 'Otro',
}

export type TripFilters = { from?: string; to?: string; customer?: string; reason?: string; status?: string; limit?: number }

export const useTrips = (f: TripFilters = {}) => {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries({ limit: 50, ...f })) if (v) sp.set(k, String(v))
  return useQuery({ queryKey: ['trips', sp.toString()], queryFn: () => api<Trip[]>(`/trips?${sp}`), placeholderData: (p) => p })
}

export const useTrip = (id: string | undefined) =>
  useQuery({ queryKey: ['trip', id], queryFn: () => api<Trip>(`/trips/${id}`), enabled: Boolean(id) })

export const useCustomReasons = () =>
  useQuery({ queryKey: ['custom-reasons'], queryFn: () => api<CustomReason[]>('/custom-reasons') })

function useInvalidateAll() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      ['trips', 'trip', 'customers', 'customer', 'custom-reasons', 'dashboard'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
    )
}

export function useSaveTrip() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: TripInput }) =>
      id ? api<Trip>(`/trips/${id}`, { method: 'PUT', body: data }) : api<Trip>('/trips', { method: 'POST', body: data }),
    onSuccess: invalidate,
  })
}

export function useDeleteTrip() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (id: string) => api(`/trips/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

export function useUpdateReason() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name?: string; default_cents?: number } }) =>
      api<CustomReason>(`/custom-reasons/${id}`, { method: 'PATCH', body: data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-reasons'] }),
  })
}

export function useRemoveReason() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api(`/custom-reasons/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-reasons'] }),
  })
}
