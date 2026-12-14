import { useState, type FormEvent } from 'react'
import { useSaveCustomer, type Customer } from '../lib/customers'

/** Formulario de cliente en hoja inferior. Sirve para crear (también desde el formulario de viaje) y editar. */
export default function CustomerForm({
  customer,
  initialName = '',
  onClose,
  onSaved,
}: {
  customer?: Customer
  initialName?: string
  onClose: () => void
  onSaved?: (c: Customer) => void
}) {
  const save = useSaveCustomer()
  const [name, setName] = useState(customer?.name ?? initialName)
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [note, setNote] = useState(customer?.note ?? '')
  const [active, setActive] = useState(customer?.active ?? true)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const c = await save.mutateAsync({ id: customer?.id, data: { name, phone, note, active } })
      onSaved?.(c)
      onClose()
    } catch (er) {
      setError((er as Error).message)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]"
      >
        <h2 className="text-xl font-extrabold">{customer ? 'Editar cliente' : 'Nuevo cliente'}</h2>
        <input className="input" placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <input
          className="input"
          placeholder="WhatsApp (ej. 0991234567)"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <input
          className="input"
          placeholder="Nota (área, turno…) opcional"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        {customer && (
          <label className="flex items-center gap-3 py-1 text-lg">
            <input type="checkbox" className="h-6 w-6 accent-black" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Cliente activo
          </label>
        )}
        {error && <p className="text-center text-red-600">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={save.isPending || !name.trim()}>
            {save.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  )
}
