import { db } from './db.ts'
import { err, isUuid, json } from './http.ts'

type Body = { name?: string; phone?: string | null; note?: string | null; active?: boolean }

const clean = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim() : ''
  return s === '' ? null : s
}

function validate(b: Body, partial = false): string | null {
  if (!partial || b.name !== undefined) {
    if (!b.name || !b.name.trim()) return 'El nombre es obligatorio.'
    if (b.name.length > 120) return 'El nombre es muy largo.'
  }
  if (b.phone && !/^[+\d][\d\s()-]{5,19}$/.test(b.phone.trim())) return 'El teléfono no es válido.'
  return null
}

export async function customersRoute(req: Request, path: string): Promise<Response | null> {
  const m = path.match(/^\/customers(?:\/([^/]+))?$/)
  if (!m) return null
  const id = m[1]

  if (!id && req.method === 'GET') {
    const url = new URL(req.url)
    const q = (url.searchParams.get('q') ?? '').trim().replace(/[\\%_]/g, '\\$&')
    const all = url.searchParams.get('all') === '1'
    const rows = await db.sql`
      SELECT c.id, c.name, c.phone, c.note, c.active, c.created_at,
             coalesce(sum(tp.share_cents) FILTER (WHERE tp.status = 'pendiente'), 0)::int AS pending_cents,
             coalesce(sum(tp.share_cents) FILTER (WHERE tp.status = 'pagado'), 0)::int AS paid_cents,
             (count(tp.id) FILTER (WHERE tp.status = 'pendiente'))::int AS pending_trips
      FROM customers c
      LEFT JOIN trip_passengers tp ON tp.customer_id = c.id
      WHERE (${q} = '' OR c.name ILIKE '%' || ${q} || '%')
        AND (${all}::boolean OR c.active)
      GROUP BY c.id
      ORDER BY lower(c.name)`
    return json(rows)
  }

  if (!id && req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as Body
    const e = validate(b)
    if (e) return err(e)
    const [row] = await db.sql`
      INSERT INTO customers (name, phone, note)
      VALUES (${b.name!.trim()}, ${clean(b.phone)}, ${clean(b.note)})
      RETURNING id, name, phone, note, active, created_at`
    return json({ ...row, pending_cents: 0, paid_cents: 0, pending_trips: 0 }, 201)
  }

  if (id && !isUuid(id)) return err('Cliente no válido', 404)

  if (id && req.method === 'GET') {
    const [c] = await db.sql`
      SELECT c.id, c.name, c.phone, c.note, c.active, c.created_at,
             coalesce(sum(tp.share_cents) FILTER (WHERE tp.status = 'pendiente'), 0)::int AS pending_cents,
             coalesce(sum(tp.share_cents) FILTER (WHERE tp.status = 'pagado'), 0)::int AS paid_cents,
             (count(tp.id) FILTER (WHERE tp.status = 'pendiente'))::int AS pending_trips
      FROM customers c LEFT JOIN trip_passengers tp ON tp.customer_id = c.id
      WHERE c.id = ${id} GROUP BY c.id`
    if (!c) return err('Cliente no encontrado', 404)
    const trips = await db.sql`
      SELECT tp.id, tp.status, tp.share_cents, tp.paid_at, tp.paid_by,
             t.id AS trip_id, to_char(t.trip_date, 'YYYY-MM-DD') AS trip_date,
             to_char(t.trip_time, 'HH24:MI') AS trip_time,
             t.reason, t.custom_reason, t.total_cents, t.created_by,
             (SELECT count(*) FROM trip_passengers x WHERE x.trip_id = t.id)::int AS passengers
      FROM trip_passengers tp JOIN trips t ON t.id = tp.trip_id
      WHERE tp.customer_id = ${id}
      ORDER BY t.trip_date DESC, t.created_at DESC`
    return json({ customer: c, trips })
  }

  if (id && req.method === 'PATCH') {
    const b = (await req.json().catch(() => ({}))) as Body
    const e = validate(b, true)
    if (e) return err(e)
    const [row] = await db.sql`
      UPDATE customers SET
        name = coalesce(${b.name?.trim() ?? null}, name),
        phone = CASE WHEN ${b.phone !== undefined}::boolean THEN ${clean(b.phone)} ELSE phone END,
        note = CASE WHEN ${b.note !== undefined}::boolean THEN ${clean(b.note)} ELSE note END,
        active = coalesce(${b.active ?? null}::boolean, active)
      WHERE id = ${id}
      RETURNING id, name, phone, note, active, created_at`
    return row ? json(row) : err('Cliente no encontrado', 404)
  }

  return err('Método no permitido', 405)
}
