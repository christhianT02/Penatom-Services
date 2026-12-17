import { useSettings, whoCode } from '../lib/settings'

/** Etiqueta corta (ej. 2JTO) de quién registró o cobró un movimiento. */
export default function WhoTag({ name, label }: { name: string | null | undefined; label?: string }) {
  const { data } = useSettings()
  if (!name) return null
  const code = whoCode(data, name)
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap" title={name}>
      {label && <span className="text-[11px] font-semibold text-gray-500">{label}</span>}
      <span className="rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-extrabold tracking-wide text-taxi">{code}</span>
    </span>
  )
}

/** Leyenda: qué significa cada código. */
export function WhoLegend() {
  const { data } = useSettings()
  if (!data) return null
  return (
    <p className="px-1 pt-1 text-center text-xs text-gray-500">
      {data.partner_names.map((n, i) => (
        <span key={n}>
          {i > 0 && ' · '}
          <b className="text-ink">{whoCode(data, n)}</b> = {n}
        </span>
      ))}
    </p>
  )
}
