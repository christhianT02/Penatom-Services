import { useState } from 'react'
import { parseMoney } from '../../lib/format'
import { useSaveSettings, type Settings } from '../../lib/settings'
import Card from './Card'

const FIELDS = [
  ['default_salida_cents', 'Salida de jornada'],
  ['default_ingreso_cents', 'Ingreso de jornada'],
  ['default_libre_cents', 'Alquiler libre'],
  ['default_otro_cents', 'Otro'],
] as const

export default function DefaultsSection({ s }: { s: Settings }) {
  const save = useSaveSettings()
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIELDS.map(([k]) => [k, (s[k] / 100).toFixed(2)])),
  )
  const [msg, setMsg] = useState('')
  const parsed = FIELDS.map(([k]) => parseMoney(vals[k]))
  const valid = parsed.every((v) => v != null)
  const dirty = FIELDS.some(([k], i) => parsed[i] !== s[k])

  async function doSave() {
    setMsg('')
    try {
      await save.mutateAsync(Object.fromEntries(FIELDS.map(([k], i) => [k, parsed[i]!])))
      setMsg('Valores guardados ✅')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <Card title="Valores por defecto" hint="Se rellenan solos al elegir el motivo; siempre se pueden cambiar en cada viaje.">
      {FIELDS.map(([k, label]) => (
        <label key={k} className="flex items-center justify-between gap-3">
          <span className="text-lg font-semibold">{label}</span>
          <span className="relative w-32">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
            <input
              className="input py-3 pl-7 text-right font-bold"
              inputMode="decimal"
              value={vals[k]}
              onChange={(e) => setVals({ ...vals, [k]: e.target.value })}
            />
          </span>
        </label>
      ))}
      {msg && <p className="text-center">{msg}</p>}
      <button className="btn btn-dark" disabled={!valid || !dirty || save.isPending} onClick={doSave}>Guardar valores</button>
    </Card>
  )
}
