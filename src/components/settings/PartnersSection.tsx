import { useState } from 'react'
import { useSession } from '../../lib/session'
import { useSaveSettings, type Settings } from '../../lib/settings'
import Card from './Card'

export default function PartnersSection({ s }: { s: Settings }) {
  const save = useSaveSettings()
  const { who, setWho } = useSession()
  const [names, setNames] = useState<string[]>(s.partner_names)
  const [msg, setMsg] = useState('')
  const clean = names.map((n) => n.trim())
  const valid = clean.length >= 1 && clean.every(Boolean) && new Set(clean.map((n) => n.toLowerCase())).size === clean.length
  const dirty = clean.join('|') !== s.partner_names.join('|')

  async function doSave() {
    setMsg('')
    try {
      const r = await save.mutateAsync({ partner_names: clean })
      // Si renombraste a quien usa este celular, se le pide elegir de nuevo.
      if (who && !r.partner_names.includes(who)) setWho(null)
      else setMsg('Nombres guardados ✅')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <Card title="Socios" hint="Estos nombres aparecen en “¿Quién eres?” y se registran en cada viaje y cobro. Los registros anteriores conservan el nombre con el que se hicieron.">
      {names.map((n, i) => (
        <div key={i} className="flex gap-2">
          <input className="input py-3" value={n} onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} />
          {names.length > 1 && (
            <button className="rounded-2xl bg-silver-2 px-4 text-xl" aria-label="Quitar" onClick={() => setNames(names.filter((_, j) => j !== i))}>×</button>
          )}
        </div>
      ))}
      {names.length < 6 && (
        <button className="w-full text-sm font-bold underline" onClick={() => setNames([...names, ''])}>+ Agregar socio</button>
      )}
      {!valid && <p className="text-sm text-red-600">Los nombres no pueden estar vacíos ni repetidos.</p>}
      {msg && <p className="text-center">{msg}</p>}
      <button className="btn btn-dark" disabled={!valid || !dirty || save.isPending} onClick={doSave}>Guardar nombres</button>
    </Card>
  )
}
