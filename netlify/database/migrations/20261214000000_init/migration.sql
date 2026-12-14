-- PeñaTom Service — esquema inicial. Montos siempre en CENTAVOS (integer).

-- Cuenta compartida (una sola fila). El PIN se guarda como hash.
CREATE TABLE app_auth (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  username text NOT NULL,
  pin_hash text NOT NULL,
  ver integer NOT NULL DEFAULT 1,
  fails integer NOT NULL DEFAULT 0,
  locked_until timestamptz
);

-- Configuración (una sola fila)
CREATE TABLE settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  partner_names text[] NOT NULL DEFAULT ARRAY['Jhon Tomala','Jimmy Peñaloza'],
  default_salida_cents integer NOT NULL DEFAULT 300 CHECK (default_salida_cents >= 0),
  default_ingreso_cents integer NOT NULL DEFAULT 300 CHECK (default_ingreso_cents >= 0),
  default_libre_cents integer NOT NULL DEFAULT 1000 CHECK (default_libre_cents >= 0),
  default_otro_cents integer NOT NULL DEFAULT 0 CHECK (default_otro_cents >= 0),
  whatsapp_template text NOT NULL DEFAULT
E'Hola {nombre} 👋, te saluda PeñaTom Service 🚕.\nTe recordamos que tienes valores pendientes:\n{detalle}\nTotal pendiente: {total}\n¡Gracias por tu preferencia!'
);

CREATE TABLE customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  phone text,
  note text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customers_name_idx ON customers (lower(name));

CREATE TABLE custom_reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
  default_cents integer NOT NULL DEFAULT 0 CHECK (default_cents >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE trip_reason AS ENUM ('salida','ingreso','libre','otro');
CREATE TYPE pay_status AS ENUM ('pendiente','pagado');

CREATE TABLE trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_date date NOT NULL,
  trip_time time,
  reason trip_reason NOT NULL,
  custom_reason text,
  total_cents integer NOT NULL CHECK (total_cents >= 0),
  note text,
  created_by text NOT NULL,
  linked_trip_id uuid REFERENCES trips(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trips_date_idx ON trips (trip_date DESC);

CREATE TABLE trip_passengers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  share_cents integer NOT NULL CHECK (share_cents >= 0),
  status pay_status NOT NULL DEFAULT 'pendiente',
  paid_at timestamptz,
  paid_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tp_trip_idx ON trip_passengers (trip_id);
CREATE INDEX tp_customer_idx ON trip_passengers (customer_id, status);

-- La suma de las partes debe ser igual al total del viaje (se revisa al cerrar la transacción).
CREATE FUNCTION check_trip_sum() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_trip uuid; v_total integer; v_sum integer;
BEGIN
  v_trip := coalesce(NEW.trip_id, OLD.trip_id);
  SELECT total_cents INTO v_total FROM trips WHERE id = v_trip;
  IF v_total IS NULL THEN RETURN NULL; END IF;
  SELECT coalesce(sum(share_cents),0) INTO v_sum FROM trip_passengers WHERE trip_id = v_trip;
  IF v_sum <> v_total THEN
    RAISE EXCEPTION 'La suma de las partes (%) no coincide con el total del viaje (%)', v_sum, v_total;
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER trg_check_trip_sum
  AFTER INSERT OR UPDATE OR DELETE ON trip_passengers
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_trip_sum();
