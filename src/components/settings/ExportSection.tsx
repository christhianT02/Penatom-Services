import { useState } from 'react'
import { exportCsv, exportXlsx, fetchRange } from '../../lib/export'
import Card from './Card'

const todayGye = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' })

export default function ExportSection() {
  const today = todayGye()
  const [from, setFrom] = useState(today.slice(0, 8) + '01')
  const [to, setTo] = useState(today)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function run(kind: 'xlsx' | 'csv') {
    setBusy(true)
    setMsg('')
    try {
      const trips = await fetchRange(from, to)
      if (trips.length === 0) return setMsg('No hay viajes en ese rango.')
      if (kind === 'xlsx') await exportXlsx(trips, from, to)
      else exportCsv(trips, from, to)
      setMsg(`Listo: ${trips.length} viaje${trips.length === 1 ? '' : 's'} exportado${trips.length === 1 ? '' : 's'} ✅`)
    } catch (e) {
      setMsg((e as Error).message || 'No se pudo exportar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Exportar viajes" hint="Una fila por pasajero, con su parte, estado de pago y quién cobró.">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-bold uppercase text-gray-500">Desde
          <input type="date" className="input mt-1 py-3" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="text-xs font-bold uppercase text-gray-500">Hasta
          <input type="date" className="input mt-1 py-3" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {msg && <p className="text-center">{msg}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-primary" disabled={busy} onClick={() => run('xlsx')}>Excel</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => run('csv')}>CSV</button>
      </div>
      <p className="text-xs text-gray-500">El CSV usa “;” como separador y coma decimal, listo para Excel en español.</p>
    </Card>
  )
}
