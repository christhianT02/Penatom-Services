import { api } from './api'
import { formatDate } from './format'
import { tripTitle, type Trip } from './trips'

const HEADERS = [
  'Fecha', 'Hora', 'Motivo', 'Cliente', 'Valor total del viaje', 'Pasajeros en el viaje',
  'Parte del cliente', 'Estado', 'Fecha de pago', 'Cobrado por', 'Registrado por', 'Nota',
] as const

const fmtPaid = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-EC', {
        timeZone: 'America/Guayaquil', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
      })
    : ''

/** Una fila por pasajero (cada pasajero tiene su propia deuda). Montos en dólares con 2 decimales. */
function toRows(trips: Trip[]) {
  const rows: (string | number)[][] = []
  for (const t of trips) {
    for (const p of t.passengers) {
      rows.push([
        formatDate(t.trip_date), t.trip_time ?? '', tripTitle(t), p.name,
        t.total_cents / 100, t.passengers.length, p.share_cents / 100,
        p.status === 'pagado' ? 'Pagado' : 'Pendiente', fmtPaid(p.paid_at), p.paid_by ?? '', t.created_by, t.note ?? '',
      ])
    }
  }
  return rows
}

export async function fetchRange(from: string, to: string): Promise<Trip[]> {
  const sp = new URLSearchParams({ limit: '5000' })
  if (from) sp.set('from', from)
  if (to) sp.set('to', to)
  return api<Trip[]>(`/trips?${sp}`)
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

const fileName = (ext: string, from: string, to: string) =>
  `penatom-viajes_${from || 'inicio'}_${to || 'hoy'}.${ext}`

/** Excel (.xlsx): los montos son números reales, sin problemas de coma/punto decimal. */
export async function exportXlsx(trips: Trip[], from: string, to: string) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const money = { format: '"$"#,##0.00' }
  const data = [
    HEADERS.map((h) => ({ value: h, fontWeight: 'bold' as const })),
    ...toRows(trips).map((r) =>
      r.map((v, i) => {
        if (typeof v !== 'number') return { value: v === '' ? undefined : v }
        return i === 4 || i === 6 ? { value: v, ...money } : { value: v }
      }),
    ),
  ]
  const blob = await writeExcelFile(data as never, {
    columns: [{ width: 12 }, { width: 8 }, { width: 22 }, { width: 24 }, { width: 14 }, { width: 12 }, { width: 14 }, { width: 11 }, { width: 18 }, { width: 16 }, { width: 16 }, { width: 30 }],
  }).toBlob()
  download(blob, fileName('xlsx', from, to))
}

/** CSV para Excel en español: separador ";" y coma decimal, con BOM UTF-8 para las tildes y la ñ. */
export function exportCsv(trips: Trip[], from: string, to: string) {
  const MONEY_COLS = new Set([4, 6])
  const cell = (v: string | number, i: number) => {
    const s = typeof v === 'number' ? (MONEY_COLS.has(i) ? v.toFixed(2).replace('.', ',') : String(v)) : v.replace(', ', ' ')
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [HEADERS as readonly string[], ...toRows(trips)].map((r) => r.map((v, i) => cell(v, i)).join(';'))
  download(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), fileName('csv', from, to))
}
