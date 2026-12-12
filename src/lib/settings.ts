import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from './supabase'

export type Settings = {
  id: string
  partner_names: string[]
  default_salida_cents: number
  default_ingreso_cents: number
  default_libre_cents: number
  default_otro_cents: number
  whatsapp_template: string
}

/** Lee la configuración; si no existe aún, la crea con los valores por defecto. */
async function fetchSettings(): Promise<Settings> {
  const { data, error } = await supabase.from('settings').select('*').maybeSingle()
  if (error) throw error
  if (data) return data as Settings
  const { data: created, error: e2 } = await supabase.from('settings').insert({}).select('*').single()
  if (e2) throw e2
  return created as Settings
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: fetchSettings })
}

/** Suscripción en tiempo real: cualquier cambio en estas tablas refresca la caché. */
export function useRealtimeSync() {
  const qc = useQueryClient()
  useEffect(() => {
    const ch = supabase.channel('penatom-sync')
    for (const table of ['settings', 'customers', 'custom_reasons', 'trips', 'trip_passengers']) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        qc.invalidateQueries({ queryKey: [table] })
        qc.invalidateQueries({ queryKey: ['dashboard'] })
      })
    }
    ch.subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [qc])
}
