import { Link } from 'react-router-dom'
import { waPhone } from '../lib/format'
import { useSettings } from '../lib/settings'
import { buildMessage, DEFAULT_TEMPLATE, waLink, type DebtLine } from '../lib/whatsapp'

/** "Recordar por WhatsApp": abre wa.me con el mensaje ya escrito (sin API de pago). */
export default function WhatsAppButton({
  customerId,
  name,
  phone,
  lines,
}: {
  customerId: string
  name: string
  phone: string | null
  lines: DebtLine[]
}) {
  const { data: settings } = useSettings()
  const message = buildMessage(settings?.whatsapp_template ?? DEFAULT_TEMPLATE, name, lines)
  const href = waLink(phone, message)

  if (!waPhone(phone)) {
    return (
      <Link to={`/clientes/${customerId}`} className="btn block bg-silver-2 text-center text-base text-gray-700">
        📵 Falta un teléfono válido — agregar
      </Link>
    )
  }
  return (
    <a href={href!} target="_blank" rel="noopener noreferrer" className="btn block bg-[#25D366] text-center text-white">
      💬 Recordar por WhatsApp
    </a>
  )
}
