import { useState } from 'react'
import { formatCents, parseMoney } from '../../lib/format'
import { useCustomReasons, useRemoveReason, useUpdateReason, type CustomReason } from '../../lib/trips'
import Card from './Card'

function Row({ r }: { r: CustomReason }) {
  const upd = useUpdateReason()
  const rem = useRemoveReason()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(r.name)
  const [val, setVal] = useState((r.default_cents / 100).toFixed(2))
  const [err, setErr] = useState('')

  async function save() {
    const cents = parseMoney(val)
    if (cents == null || !name.trim()) return setErr('Revisa el nombre y el valor.')
    try {
      await upd.mutateAsync({ id: r.id, data: { name: name.trim(), default_cents: cents } })
      setEditing(false)
      setErr('')
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  if (!editing) {
    return (
      <li className="flex items-center justify-between gap-2 rounded-xl bg-silver-2 p-3">
        <div className="min-w-0">
          <div className="truncate font-bold">{r.name}</div>
          <div className="text-sm text-gray-500">{formatCents(r.default_cents)}</div>
        </div>
        <div className="flex shrink-0 gap-2 text-sm font-bold">
          <button className="rounded-lg bg-white px-3 py-2" onClick={() => setEditing(true)}>Editar</button>
          <button
            className="rounded-lg bg-white px-3 py-2 text-red-700"
            onClick={() => window.confirm(`¿Quitar el motivo “${r.name}”? Los viajes ya registrados no cambian.`) && rem.mutate(r.id)}
          >
            Quitar
          </button>
        </div>
      </li>
    )
  }
  return (
    <li className="space-y-2 rounded-xl bg-silver-2 p-3">
      <input className="input py-3" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="input py-3" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-ghost !py-3" onClick={() => setEditing(false)}>Cancelar</button>
        <button className="btn btn-dark !py-3" disabled={upd.isPending} onClick={save}>Guardar</button>
      </div>
    </li>
  )
}

export default function ReasonsSection() {
  const { data } = useCustomReasons()
  return (
    <Card title="Motivos guardados" hint="Se guardan solos cuando registras un viaje con motivo “Otro”.">
      {data?.length === 0 && <p className="text-gray-500">Aún no hay motivos guardados.</p>}
      <ul className="space-y-2">{data?.map((r) => <Row key={r.id} r={r} />)}</ul>
    </Card>
  )
}
