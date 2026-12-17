import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import CustomerPicker, { type Picked } from '../components/CustomerPicker'
import WhoTag from '../components/WhoTag'
import { formatCents, parseMoney } from '../lib/format'
import { useSession } from '../lib/session'
import { useSettings, type Settings } from '../lib/settings'
import { splitCents } from '../lib/split'
import {
  REASON_NAMES, useCustomReasons, useDeleteTrip, useSaveTrip, useTrip,
  type PayStatus, type Reason,
} from '../lib/trips'

const todayGye = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' })
const centsStr = (c: number) => (c > 0 ? (c / 100).toFixed(2) : '')

function defaultFor(s: Settings | undefined, r: Reason): number {
  if (!s) return 0
  return { salida: s.default_salida_cents, ingreso: s.default_ingreso_cents, libre: s.default_libre_cents, otro: s.default_otro_cents }[r]
}

/** Se reinicia por completo al cambiar de viaje o de parámetros (p. ej. al registrar el regreso). */
export default function TripForm() {
  const { pathname, search } = useLocation()
  return <TripFormInner key={pathname + search} />
}

function TripFormInner() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { who } = useSession()
  const { data: settings } = useSettings()
  const { data: saved } = useCustomReasons()
  const { data: existing, isLoading: loadingTrip } = useTrip(id)
  const save = useSaveTrip()
  const del = useDeleteTrip()

  const qReason = params.get('reason')
  const [date, setDate] = useState(params.get('date') || todayGye())
  const [time, setTime] = useState('')
  const [reason, setReason] = useState<Reason>(qReason === 'ingreso' || qReason === 'salida' ? qReason : 'salida')
  const [customReason, setCustomReason] = useState('')
  const [totalStr, setTotalStr] = useState('')
  const [totalTouched, setTotalTouched] = useState(false)
  const [pax, setPax] = useState<Picked[]>([])
  const [manual, setManual] = useState(false)
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<Record<string, PayStatus>>({})
  const [defaultStatus, setDefaultStatus] = useState<PayStatus>('pendiente')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [askLink, setAskLink] = useState<{ id: string; reason: Reason; date: string } | null>(null)
  const linkedFrom = params.get('link')

  // Cargar viaje existente (editar)
  const loaded = useRef(false)
  useEffect(() => {
    if (!existing || loaded.current) return
    loaded.current = true
    setDate(existing.trip_date)
    setTime(existing.trip_time ?? '')
    setReason(existing.reason)
    setCustomReason(existing.custom_reason ?? '')
    setTotalStr((existing.total_cents / 100).toFixed(2))
    setTotalTouched(true)
    setPax(existing.passengers.map((p) => ({ id: p.customer_id, name: p.name })))
    setStatus(Object.fromEntries(existing.passengers.map((p) => [p.customer_id, p.status])))
    setNote(existing.note ?? '')
    const even = splitCents(existing.total_cents, existing.passengers.length)
    const isEven = existing.passengers.map((p) => p.share_cents).sort().join() === [...even].sort().join()
    if (!isEven) {
      setManual(true)
      setOverrides(Object.fromEntries(existing.passengers.map((p) => [p.customer_id, (p.share_cents / 100).toFixed(2)])))
    }
  }, [existing])

  // Valor por defecto según el motivo (siempre editable)
  useEffect(() => {
    if (!totalTouched && settings) setTotalStr(centsStr(defaultFor(settings, reason)))
  }, [reason, settings, totalTouched])

  const totalCents = parseMoney(totalStr)
  const computed = totalCents != null ? splitCents(totalCents, pax.length) : []
  const amountText = (p: Picked, i: number) => (manual ? overrides[p.id] ?? '' : computed[i] != null ? (computed[i] / 100).toFixed(2) : '')
  const shares = pax.map((p, i) => (manual ? parseMoney(overrides[p.id] ?? '') : computed[i] ?? null))
  const sharesOk = shares.every((s) => s != null)
  const sum = sharesOk ? (shares as number[]).reduce((a, b) => a + b, 0) : null
  const diff = totalCents != null && sum != null ? totalCents - sum : null
  const valid =
    totalCents != null && pax.length > 0 && sharesOk && diff === 0 && Boolean(date) &&
    (reason !== 'otro' || customReason.trim().length > 0)

  const allStatuses = pax.map((p) => status[p.id] ?? 'pendiente')
  const groupStatus: PayStatus | 'mixto' = allStatuses.length === 0 ? defaultStatus
    : allStatuses.every((s) => s === 'pagado') ? 'pagado'
    : allStatuses.every((s) => s === 'pendiente') ? 'pendiente' : 'mixto'

  function changeReason(r: Reason) {
    setReason(r)
    setTotalTouched(false)
    setManual(false)
  }
  function onTotal(v: string) {
    setTotalStr(v)
    setTotalTouched(true)
    setManual(false)
  }
  function pickSaved(name: string, cents: number) {
    setCustomReason(name)
    setTotalStr(centsStr(cents))
    setTotalTouched(true)
    setManual(false)
  }
  function addPax(c: Picked) {
    setPax((l) => [...l, c])
    setStatus((s) => ({ ...s, [c.id]: defaultStatus }))
    setManual(false)
  }
  function removePax(pid: string) {
    setPax((l) => l.filter((p) => p.id !== pid))
    setManual(false)
  }
  function editAmount(pid: string, v: string) {
    if (!manual) {
      const o: Record<string, string> = {}
      pax.forEach((p, i) => (o[p.id] = ((computed[i] ?? 0) / 100).toFixed(2)))
      setOverrides({ ...o, [pid]: v })
      setManual(true)
    } else setOverrides({ ...overrides, [pid]: v })
  }
  function setAllStatus(s: PayStatus) {
    setDefaultStatus(s)
    setStatus(Object.fromEntries(pax.map((p) => [p.id, s])))
  }

  async function submit() {
    setError('')
    if (!valid || totalCents == null || !who) return
    try {
      const trip = await save.mutateAsync({
        id,
        data: {
          trip_date: date,
          trip_time: time || null,
          reason,
          custom_reason: reason === 'otro' ? customReason.trim() : null,
          total_cents: totalCents,
          note: note.trim() || null,
          actor: who,
          linked_trip_id: isEdit ? undefined : linkedFrom,
          passengers: pax.map((p, i) => ({
            customer_id: p.id,
            share_cents: (shares as number[])[i],
            status: status[p.id] ?? 'pendiente',
          })),
        },
      })
      if (!isEdit && (reason === 'salida' || reason === 'ingreso') && !linkedFrom) {
        setAskLink({ id: trip.id, reason, date })
      } else nav('/')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function remove() {
    if (!id || !window.confirm('¿Eliminar este viaje y las deudas de todos sus pasajeros? No se puede deshacer.')) return
    try {
      await del.mutateAsync(id)
      nav('/')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (isEdit && loadingTrip) return <p className="py-6 text-center text-gray-500">Cargando…</p>

  const card = 'space-y-3 rounded-2xl bg-white p-4'
  const label = 'text-sm font-bold uppercase tracking-wide text-gray-500'

  return (
    <div className="space-y-3 pb-4">
      <Link to="/" className="text-sm font-semibold text-gray-600">← Volver</Link>
      <h1 className="text-2xl font-extrabold">{isEdit ? 'Editar viaje' : 'Nuevo viaje'}</h1>
      {existing && <WhoTag name={existing.created_by} label="Registrado por" />}

      <section className={card}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className={label}>Fecha</div>
            <input type="date" className="input mt-1" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <div className={label}>Hora (opc.)</div>
            <input type="time" className="input mt-1" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
      </section>

      <section className={card}>
        <div className={label}>Motivo</div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(REASON_NAMES) as Reason[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => changeReason(r)}
              className={`rounded-2xl px-3 py-4 text-base font-bold ${reason === r ? 'bg-ink text-taxi' : 'border border-silver bg-white'}`}
            >
              {REASON_NAMES[r]}
            </button>
          ))}
        </div>
        {reason === 'otro' && (
          <>
            <input className="input" placeholder="Escribe el motivo" value={customReason} onChange={(e) => setCustomReason(e.target.value)} />
            {saved && saved.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {saved.map((s) => (
                  <button key={s.id} type="button" onClick={() => pickSaved(s.name, s.default_cents)}
                    className="rounded-full border border-silver bg-silver-2 px-3 py-2 text-sm font-semibold">
                    {s.name} · {formatCents(s.default_cents)}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className={card}>
        <div className={label}>Valor total del viaje</div>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-gray-400">$</span>
          <input
            className="input pl-9 text-2xl font-extrabold"
            inputMode="decimal"
            placeholder="0.00"
            value={totalStr}
            onChange={(e) => onTotal(e.target.value)}
          />
        </div>
        {totalStr && totalCents == null && <p className="text-sm text-red-600">Escribe un valor como 3 o 3.50</p>}
      </section>

      <section className={card}>
        <div className={label}>{pax.length > 1 ? `Pasajeros (${pax.length})` : 'Pasajero(s)'}</div>
        <CustomerPicker selected={pax} onAdd={addPax} onRemove={removePax} />
      </section>

      {pax.length > 0 && (
        <section className={card}>
          <div className="flex items-center justify-between">
            <div className={label}>Cuánto paga cada uno</div>
            {manual && (
              <button type="button" className="text-sm font-bold underline" onClick={() => setManual(false)}>
                Partes iguales
              </button>
            )}
          </div>
          {pax.map((p, i) => (
            <div key={p.id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1 truncate text-lg font-semibold">{p.name}</div>
              <div className="relative w-28">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
                <input
                  className="input py-3 pl-7 text-right font-bold"
                  inputMode="decimal"
                  value={amountText(p, i)}
                  onChange={(e) => editAmount(p.id, e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => setStatus((s) => ({ ...s, [p.id]: (s[p.id] ?? 'pendiente') === 'pagado' ? 'pendiente' : 'pagado' }))}
                className={`w-24 rounded-xl py-3 text-sm font-bold ${(status[p.id] ?? 'pendiente') === 'pagado' ? 'bg-green-600 text-white' : 'bg-amber-100 text-amber-900'}`}
              >
                {(status[p.id] ?? 'pendiente') === 'pagado' ? 'Pagado' : 'Pendiente'}
              </button>
            </div>
          ))}
          <div className={`rounded-xl p-3 text-center font-bold ${diff === 0 ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
            {diff === 0 && 'La suma coincide con el total ✓'}
            {diff != null && diff > 0 && `Faltan ${formatCents(diff)} para llegar al total`}
            {diff != null && diff < 0 && `Sobran ${formatCents(-diff)} sobre el total`}
            {diff == null && 'Revisa los montos'}
          </div>
        </section>
      )}

      <section className={card}>
        <div className={label}>Estado de pago</div>
        <div className="grid grid-cols-2 gap-2">
          {(['pendiente', 'pagado'] as PayStatus[]).map((s) => (
            <button key={s} type="button" onClick={() => setAllStatus(s)}
              className={`rounded-2xl py-4 text-lg font-bold ${groupStatus === s ? (s === 'pagado' ? 'bg-green-600 text-white' : 'bg-taxi text-ink') : 'border border-silver bg-white'}`}>
              {s === 'pagado' ? 'Pagado' : 'Pendiente'}
            </button>
          ))}
        </div>
        {groupStatus === 'mixto' && <p className="text-sm text-gray-500">Algunos pasajeros ya pagaron y otros no.</p>}
        <input className="input" placeholder="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
      </section>

      {error && <p className="rounded-xl bg-red-50 p-3 text-center text-red-700">{error}</p>}
      <button className="btn btn-primary" disabled={!valid || save.isPending} onClick={submit}>
        {save.isPending ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Guardar viaje'}
      </button>
      {isEdit && (
        <button className="btn btn-ghost !text-red-700" onClick={remove} disabled={del.isPending}>Eliminar viaje</button>
      )}

      {askLink && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50">
          <div className="mx-auto w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
            <h2 className="text-xl font-extrabold">Viaje guardado ✅</h2>
            <p className="text-lg">
              {askLink.reason === 'salida'
                ? '¿Registrar el regreso (Ingreso de jornada)?'
                : '¿Registrar la salida (Salida de jornada)?'}
            </p>
            <p className="text-sm text-gray-500">Podrás elegir los pasajeros (pueden ser otras personas) y cambiar la fecha.</p>
            <button
              className="btn btn-primary"
              onClick={() =>
                nav(`/viajes/nuevo?reason=${askLink.reason === 'salida' ? 'ingreso' : 'salida'}&date=${askLink.date}&link=${askLink.id}`, { replace: true })
              }
            >
              Sí, registrar
            </button>
            <button className="btn btn-ghost" onClick={() => nav('/')}>Ahora no</button>
          </div>
        </div>
      )}
    </div>
  )
}
