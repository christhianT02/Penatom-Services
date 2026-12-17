import { db } from './db.ts'
import { err, isUuid, json } from './http.ts'

const TZ = `'America/Guayaquil'`
// "Hoy", "esta semana" (desde el lunes) y "este mes" se calculan SIEMPRE en hora de Guayaquil.
const LOCAL_PAID = `(paid_at AT TIME ZONE ${TZ})::date`
const LOCAL_TODAY = `(now() AT TIME ZONE ${TZ})::date`

type Row = Record<string, any>

export async function dashboardRoute(req: Request, path: string): Promise<Response | null> {
  if (path === '/dashboard' && req.method === 'GET') {
    const [sum] = (
      await db.pool.query(`
        SELECT
          coalesce(sum(share_cents) FILTER (WHERE status = 'pendiente'), 0)::int AS pending_cents,
          coalesce(sum(share_cents) FILTER (WHERE status = 'pagado' AND ${LOCAL_PAID} = ${LOCAL_TODAY}), 0)::int AS today_cents,
          coalesce(sum(share_cents) FILTER (WHERE status = 'pagado'
            AND ${LOCAL_PAID} >= date_trunc('week', ${LOCAL_TODAY})::date), 0)::int AS week_cents,
          coalesce(sum(share_cents) FILTER (WHERE status = 'pagado'
            AND ${LOCAL_PAID} >= date_trunc('month', ${LOCAL_TODAY})::date), 0)::int AS month_cents
        FROM trip_passengers`)
    ).rows
    const [mt] = (
      await db.pool.query(`
        SELECT count(*)::int AS n FROM trips
        WHERE trip_date >= date_trunc('month', ${LOCAL_TODAY})::date
          AND trip_date < (date_trunc('month', ${LOCAL_TODAY}) + interval '1 month')::date`)
    ).rows

    const pend = (
      await db.pool.query(`
        SELECT tp.id, tp.share_cents, c.id AS customer_id, c.name, c.phone,
               t.id AS trip_id, to_char(t.trip_date, 'YYYY-MM-DD') AS trip_date,
               to_char(t.trip_time, 'HH24:MI') AS trip_time, t.reason, t.custom_reason, t.total_cents, t.created_by,
               (SELECT count(*) FROM trip_passengers x WHERE x.trip_id = t.id)::int AS passengers
        FROM trip_passengers tp
        JOIN customers c ON c.id = tp.customer_id
        JOIN trips t ON t.id = tp.trip_id
        WHERE tp.status = 'pendiente'
        ORDER BY t.trip_date, t.trip_time NULLS LAST, t.created_at`)
    ).rows as Row[]

    const byCustomer = new Map<string, Row>()
    for (const r of pend) {
      let d = byCustomer.get(r.customer_id)
      if (!d) {
        d = { customer_id: r.customer_id, name: r.name, phone: r.phone, total_cents: 0, count: 0, items: [] }
        byCustomer.set(r.customer_id, d)
      }
      d.total_cents += r.share_cents
      d.count += 1
      d.items.push({
        id: r.id, trip_id: r.trip_id, trip_date: r.trip_date, trip_time: r.trip_time, reason: r.reason,
        custom_reason: r.custom_reason, share_cents: r.share_cents, total_cents: r.total_cents, passengers: r.passengers,
        created_by: r.created_by,
      })
    }
    const debtors = [...byCustomer.values()].sort((a, b) => b.total_cents - a.total_cents)
    return json({ ...sum, month_trips: mt.n, debtors })
  }

  if (path === '/payments' && req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as { actor?: string; passenger_ids?: string[]; customer_id?: string }
    if (!b.actor) return err('Falta saber quién cobra.')
    const ids = (b.passenger_ids ?? []).filter((x) => typeof x === 'string')
    if (ids.some((x) => !isUuid(x)) || (b.customer_id && !isUuid(b.customer_id))) return err('Datos no válidos.')
    if (ids.length === 0 && !b.customer_id) return err('Indica qué cobrar.')
    const r = await db.pool.query(
      `UPDATE trip_passengers SET status = 'pagado', paid_at = now(), paid_by = $1
       WHERE status = 'pendiente' AND (id = ANY($2::uuid[]) OR customer_id = $3::uuid)
       RETURNING id, share_cents`,
      [b.actor, ids, b.customer_id ?? null],
    )
    const total = r.rows.reduce((a: number, x: Row) => a + x.share_cents, 0)
    return json({ paid: r.rows.length, total_cents: total })
  }

  return null
}
