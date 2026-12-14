import { useState } from 'react'
import { useSession } from '../lib/session'
import { useSaveSettings, useSettings } from '../lib/settings'
import { buildMessage, DEFAULT_TEMPLATE } from '../lib/whatsapp'
import DefaultsSection from '../components/settings/DefaultsSection'
import ReasonsSection from '../components/settings/ReasonsSection'
import PartnersSection from '../components/settings/PartnersSection'
import ExportSection from '../components/settings/ExportSection'

const SAMPLE = [
  { trip_date: '2026-12-05', reason: 'salida' as const, custom_reason: null, share_cents: 150 },
  { trip_date: '2026-12-09', reason: 'ingreso' as const, custom_reason: null, share_cents: 300 },
  { trip_date: '2026-12-10', reason: 'libre' as const, custom_reason: null, share_cents: 1000 },
]

function TemplateEditor({ current }: { current: string }) {
  const save = useSaveSettings()
  const [text, setText] = useState(current)
  const [msg, setMsg] = useState('')
  const dirty = text !== current

  async function doSave(value: string) {
    setMsg('')
    try {
      await save.mutateAsync({ whatsapp_template: value })
      setText(value)
      setMsg('Plantilla guardada ✅')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4">
      <h2 className="text-lg font-extrabold">Mensaje de WhatsApp</h2>
      <p className="text-sm text-gray-500">
        Usa <b>{'{nombre}'}</b> (primer nombre), <b>{'{detalle}'}</b> (una línea por viaje) y <b>{'{total}'}</b> (deuda total).
      </p>
      <textarea className="input min-h-44 text-base" value={text} onChange={(e) => setText(e.target.value)} />
      <div>
        <div className="mb-1 text-xs font-bold uppercase text-gray-500">Vista previa</div>
        <pre className="whitespace-pre-wrap rounded-xl bg-[#DCF8C6] p-3 font-sans text-sm">{buildMessage(text, 'Juan Pérez', SAMPLE)}</pre>
      </div>
      {msg && <p className="text-center">{msg}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-ghost" disabled={text === DEFAULT_TEMPLATE || save.isPending} onClick={() => doSave(DEFAULT_TEMPLATE)}>
          Restablecer
        </button>
        <button className="btn btn-dark" disabled={!dirty || !text.trim() || save.isPending} onClick={() => doSave(text)}>
          Guardar
        </button>
      </div>
    </section>
  )
}

export default function SettingsPage() {
  const { who, setWho, logout, changePin } = useSession()
  const { data } = useSettings()
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState('')

  async function doChange() {
    const r = await changePin(cur, next)
    setMsg(r.error ?? 'PIN cambiado ✅')
    if (!r.error) { setCur(''); setNext('') }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4">
        <div className="text-sm text-gray-500">Este celular es de</div>
        <div className="text-xl font-extrabold">{who}</div>
        {data && data.partner_names.length > 1 && (
          <button className="btn btn-ghost mt-3" onClick={() => setWho(null)}>Cambiar de persona</button>
        )}
      </section>

      {data && <DefaultsSection s={data} />}
      <ReasonsSection />
      {data && <PartnersSection s={data} />}
      {data && <TemplateEditor current={data.whatsapp_template} />}
      <ExportSection />

      <section className="space-y-3 rounded-2xl bg-white p-4">
        <h2 className="text-lg font-extrabold">Cambiar PIN</h2>
        <input className="input" type="password" inputMode="numeric" maxLength={6} placeholder="PIN actual"
          value={cur} onChange={(e) => setCur(e.target.value.replace(/\D/g, ''))} />
        <input className="input" type="password" inputMode="numeric" maxLength={6} placeholder="PIN nuevo (6 dígitos)"
          value={next} onChange={(e) => setNext(e.target.value.replace(/\D/g, ''))} />
        {msg && <p className="text-center">{msg}</p>}
        <button className="btn btn-dark" disabled={cur.length !== 6 || next.length !== 6} onClick={doChange}>
          Cambiar PIN
        </button>
      </section>

      <button
        className="btn btn-ghost"
        onClick={logout}
      >
        Cerrar sesión
      </button>
    </div>
  )
}
