import { useState } from 'react'
import { useSession } from '../../lib/session'
import { useSaveSettings, type Settings } from '../../lib/settings'
import Card from './Card'

type Row = { name: string; code: string }

export default function PartnersSection({ s }: { s: Settings }) {
  const save = useSaveSettings()
  const { who, setWho } = useSession()
  const [rows, setRows] = useState<Row[]>(() => s.partner_names.map((name, i) => ({ name, code: s.partner_codes?.[i] ?? '' })))
  const [msg, setMsg] = useState('')

  const names = rows.map((r) => r.name.trim())
  const codes = rows.map((r) => r.code.trim().toUpperCase())
  const namesOk = names.every(Boolean) && new Set(names.map((n) => n.toLowerCase())).size === names.length
  const codesOk = codes.every((c) => /^[A-Z0-9]{2,6}$/.test(c)) && new Set(codes).size === codes.length
  const valid = rows.length >= 1 && namesOk && codesOk
  const dirty = names.join('|') !== s.partner_names.join('|') || codes.join('|') !== (s.partner_codes ?? []).join('|')

  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  async function doSave() {
    setMsg('')
    try {
      const r = await save.mutateAsync({ partner_names: names, partner_codes: codes })
      // Si renombraste a quien usa este celular, se le pide elegir de nuevo.
      if (who && !r.partner_names.includes(who)) setWho(null)
      else setMsg('Guardado ✅')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <Card
      title="Socios y códigos"
      hint="El código (ej. 2JTO) aparece en cada viaje y cobro para saber quién lo hizo. Los registros anteriores conservan el nombre con el que se hicieron."
    >
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2">
          <input
            className="input min-w-0 flex-1 py-3"
            placeholder="Nombre"
            value={r.name}
            onChange={(e) => update(i, { name: e.target.value })}
          />
          <input
            className="input w-24 py-3 text-center font-extrabold uppercase tracking-wide"
            placeholder="Código"
            maxLength={6}
            autoCapitalize="characters"
            value={r.code}
            onChange={(e) => update(i, { code: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() })}
          />
          {rows.length > 1 && (
            <button className="rounded-2xl bg-silver-2 px-4 text-xl" aria-label="Quitar" onClick={() => setRows(rows.filter((_, j) => j !== i))}>×</button>
          )}
        </div>
      ))}
      {rows.length < 6 && (
        <button className="w-full text-sm font-bold underline" onClick={() => setRows([...rows, { name: '', code: '' }])}>+ Agregar socio</button>
      )}
      {!namesOk && <p className="text-sm text-red-600">Los nombres no pueden estar vacíos ni repetidos.</p>}
      {namesOk && !codesOk && <p className="text-sm text-red-600">Cada código debe tener de 2 a 6 letras o números, sin repetirse.</p>}
      {msg && <p className="text-center">{msg}</p>}
      <button className="btn btn-dark" disabled={!valid || !dirty || save.isPending} onClick={doSave}>Guardar</button>
    </Card>
  )
}
