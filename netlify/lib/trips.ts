import { db } from './db.ts'
import { err, isUuid, json } from './http.ts'

type PassIn = { customer_id: string; share_cents: number; status?: 'pendiente' | 'pagado' }
type TripIn = {
  trip_date: string
  trip_time?: string | null
  reason: string
  custom_reason?: string | null
  total_cents: number
  note?: string | null
  actor: string
  linked_trip_id?: string | null
  passengers: PassIn[]
}

const REASONS = ['salida', 'ingreso', 'libre', 'otro']
const isInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 10_000_000

function validate(b: TripIn): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.trip_date ?? '') || Number.isNaN(Date.parse(b.trip_date))) return 'La fecha es obligatoria.'
  if (b.trip_time && !/^\d{2}:\d{2}$/.test(b.trip_time)) return 'La hora no es válida.'
  if (!REASONS.includes(b.reason)) return 'Motivo no válido.'
  if (b.reason === 'otro' && !(b.custom_reason ?? '').trim()) return 'Escribe el motivo.'
  if (!isInt(b.total_cents)) return 'El valor no es válido.'
  if (!b.actor || typeof b.actor !== 'string') return 'Falta saber quién registra.'
  if (!Array.isArray(b.passengers) || b.passengers.length === 0) return 'Agrega al menos un pasajero.'
  if (b.linked_trip_id && !isUuid(b.linked_trip_id)) return 'Viaje vinculado no válido.'
  const seen = new Set<string>()
  let sum = 0
  for (const p of b.passengers) {
    if (!p || !isUuid(p.customer_id)) return 'Pasajero no válido.'
    if (seen.has(p.customer_id)) return 'Un cliente está repetido.'
    seen.add(p.customer_id)
    if (!isInt(p.share_cents)) return 'Una de las partes no es válida.'
    sum += p.share_cents
  }
  if (sum !== b.total_cents) {
    const d = (b.total_cents - sum) / 100
    return `La suma de las partes no coincide con el total (${d > 0 ? 'faltan' : 'sobran'} $${Math.abs(d).toFixed(2)}).`
  }
  return null
}

type Row = Record<string, any>
type Q = (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>

/** Ejecuta varias consultas en una sola transacción: o se guarda todo, o nada. */
async function withTx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  const client = await db.pool.connect()
  try {
    await client.query('BEGIN')
    const r = await fn((s, p) => client.query(s, p))
    await client.query('COMMIT')
    return r
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

type Filters = { from?: string | null; to?: string | null; customer?: string | null; reason?: string | null; status?: string | null }

async function loadTrips(id: string | null, limit: number, f: Filters = {}) {
  const from = f.from ?? null, to = f.to ?? null, customer = f.customer ?? null
  const reason = f.reason ?? null, status = f.status ?? null
  return db.sql`
    SELECT t.id, to_char(t.trip_date, 'YYYY-MM-DD') AS trip_date, to_char(t.trip_time, 'HH24:MI') AS trip_time,
           t.reason, t.custom_reason, t.total_cents, t.note, t.created_by, t.linked_trip_id, t.created_at,
           coalesce(json_agg(json_build_object(
             'id', tp.id, 'customer_id', tp.customer_id, 'name', c.name,
             'share_cents', tp.share_cents, 'status', tp.status, 'paid_at', tp.paid_at, 'paid_by', tp.paid_by
           ) ORDER BY c.name) FILTER (WHERE tp.id IS NOT NULL), '[]'::json) AS passengers
    FROM trips t
    LEFT JOIN trip_passengers tp ON tp.trip_id = t.id
    LEFT JOIN customers c ON c.id = tp.customer_id
    WHERE (${id}::uuid IS NULL OR t.id = ${id}::uuid)
      AND (${from}::date IS NULL OR t.trip_date >= ${from}::date)
      AND (${to}::date IS NULL OR t.trip_date <= ${to}::date)
      AND (${reason}::text IS NULL OR t.reason::text = ${reason}::text)
      AND ((${customer}::uuid IS NULL AND ${status}::text IS NULL) OR EXISTS (
            SELECT 1 FROM trip_passengers x
            WHERE x.trip_id = t.id
              AND (${customer}::uuid IS NULL OR x.customer_id = ${customer}::uuid)
              AND (${status}::text IS NULL OR x.status::text = ${status}::text)))
    GROUP BY t.id
    ORDER BY t.trip_date DESC, t.trip_time DESC NULLS LAST, t.created_at DESC
    LIMIT ${limit}`
}

type OldPass = { status: string; paid_at: string | null; paid_by: string | null }

async function writePassengers(q: Q, tripId: string, b: TripIn, old: Map<string, OldPass>) {
  for (const p of b.passengers) {
    const status = p.status === 'pagado' ? 'pagado' : 'pendiente'
    const prev = old.get(p.customer_id)
    const keep = status === 'pagado' && prev?.status === 'pagado'
    await q(
      `INSERT INTO trip_passengers (trip_id, customer_id, share_cents, status, paid_at, paid_by)
       VALUES ($1, $2, $3, $4::pay_status, $5, $6)`,
      [
        tripId, p.customer_id, p.share_cents, status,
        status === 'pagado' ? (keep ? prev!.paid_at : new Date().toISOString()) : null,
        status === 'pagado' ? (keep ? prev!.paid_by : b.actor) : null,
      ],
    )
  }
}

async function saveCustomReason(q: Q, b: TripIn) {
  if (b.reason === 'otro' && b.custom_reason?.trim()) {
    await q(
      `INSERT INTO custom_reasons (name, default_cents) VALUES ($1, $2)
       ON CONFLICT (name) DO UPDATE SET default_cents = EXCLUDED.default_cents`,
      [b.custom_reason.trim(), b.total_cents],
    )
  }
}

export async function tripsRoute(req: Request, path: string): Promise<Response | null> {
  if (path === '/custom-reasons' && req.method === 'GET') {
    return json(await db.sql`SELECT id, name, default_cents FROM custom_reasons ORDER BY lower(name)`)
  }
  const cr = path.match(/^\/custom-reasons\/([^/]+)$/)
  if (cr) {
    const rid = cr[1]
    if (!isUuid(rid)) return err('Motivo no válido', 404)
    if (req.method === 'PATCH') {
      const b = (await req.json().catch(() => ({}))) as { name?: string; default_cents?: number }
      if (b.name !== undefined && (!b.name.trim() || b.name.length > 80)) return err('El nombre no es válido.')
      if (b.default_cents !== undefined && !isInt(b.default_cents)) return err('El valor no es válido.')
      try {
        const [row] = await db.sql`
          UPDATE custom_reasons SET
            name = coalesce(${b.name?.trim() ?? null}, name),
            default_cents = coalesce(${b.default_cents ?? null}::int, default_cents)
          WHERE id = ${rid} RETURNING id, name, default_cents`
        return row ? json(row) : err('Motivo no encontrado', 404)
      } catch (e) {
        if ((e as { code?: string }).code === '23505') return err('Ya existe un motivo con ese nombre.')
        throw e
      }
    }
    if (req.method === 'DELETE') {
      const r = await db.sql`DELETE FROM custom_reasons WHERE id = ${rid} RETURNING id`
      return r.length ? json({ ok: true }) : err('Motivo no encontrado', 404)
    }
    return err('Método no permitido', 405)
  }
  const m = path.match(/^\/trips(?:\/([^/]+))?$/)
  if (!m) return null
  const id = m[1]

  try {
    if (!id && req.method === 'GET') {
      const sp = new URL(req.url).searchParams
      const limit = Math.min(Number(sp.get('limit')) || 50, 5000)
      const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(sp.get(k) ?? '') ? sp.get(k) : null)
      const customer = sp.get('customer')
      const reason = sp.get('reason')
      const status = sp.get('status')
      if (customer && !isUuid(customer)) return err('Cliente no válido')
      return json(await loadTrips(null, limit, {
        from: date('from'), to: date('to'), customer: customer || null,
        reason: reason && REASONS.includes(reason) ? reason : null,
        status: status === 'pendiente' || status === 'pagado' ? status : null,
      }))
    }

    if (!id && req.method === 'POST') {
      const b = (await req.json().catch(() => ({}))) as TripIn
      const e = validate(b)
      if (e) return err(e)
      const newId = await withTx(async (q) => {
        const { rows } = await q(
          `INSERT INTO trips (trip_date, trip_time, reason, custom_reason, total_cents, note, created_by, linked_trip_id)
           VALUES ($1, $2, $3::trip_reason, $4, $5, $6, $7, $8) RETURNING id`,
          [b.trip_date, b.trip_time || null, b.reason, b.reason === 'otro' ? b.custom_reason!.trim() : null,
           b.total_cents, (b.note ?? '').trim() || null, b.actor, b.linked_trip_id || null],
        )
        await writePassengers(q, rows[0].id, b, new Map())
        await saveCustomReason(q, b)
        return rows[0].id as string
      })
      const [trip] = await loadTrips(newId, 1)
      return json(trip, 201)
    }

    if (id && !isUuid(id)) return err('Viaje no válido', 404)

    if (id && req.method === 'GET') {
      const [trip] = await loadTrips(id, 1)
      return trip ? json(trip) : err('Viaje no encontrado', 404)
    }

    if (id && req.method === 'PUT') {
      const b = (await req.json().catch(() => ({}))) as TripIn
      const e = validate(b)
      if (e) return err(e)
      const found = await withTx(async (q) => {
        const upd = await q(
          `UPDATE trips SET trip_date=$2, trip_time=$3, reason=$4::trip_reason, custom_reason=$5, total_cents=$6, note=$7
           WHERE id=$1 RETURNING id`,
          [id, b.trip_date, b.trip_time || null, b.reason, b.reason === 'otro' ? b.custom_reason!.trim() : null,
           b.total_cents, (b.note ?? '').trim() || null],
        )
        if (upd.rows.length === 0) return false
        const prev = await q(`SELECT customer_id, status, paid_at, paid_by FROM trip_passengers WHERE trip_id = $1`, [id])
        const old = new Map<string, OldPass>(prev.rows.map((r) => [r.customer_id as string, r as OldPass]))
        await q(`DELETE FROM trip_passengers WHERE trip_id = $1`, [id])
        await writePassengers(q, id, b, old)
        await saveCustomReason(q, b)
        return true
      })
      if (!found) return err('Viaje no encontrado', 404)
      const [trip] = await loadTrips(id, 1)
      return json(trip)
    }

    if (id && req.method === 'DELETE') {
      const r = await db.sql`DELETE FROM trips WHERE id = ${id} RETURNING id`
      return r.length ? json({ ok: true }) : err('Viaje no encontrado', 404)
    }
  } catch (e) {
    if ((e as { code?: string }).code === '23503') return err('Un cliente ya no existe. Actualiza e intenta de nuevo.')
    throw e
  }
  return err('Método no permitido', 405)
}
