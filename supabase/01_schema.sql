-- =====================================================================
-- PeñaTom Service — Esquema de base de datos (Fase 1)
-- Pega TODO este archivo en Supabase > SQL Editor > New query > Run.
-- Es seguro ejecutarlo más de una vez.
-- Montos siempre en CENTAVOS (integer): $3.00 = 300.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Configuración (una sola fila por cuenta) ----------
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_names text[] not null default array['Jhon Tomala','Jimmy Peñaloza'],
  default_salida_cents integer not null default 300 check (default_salida_cents >= 0),
  default_ingreso_cents integer not null default 300 check (default_ingreso_cents >= 0),
  default_libre_cents integer not null default 1000 check (default_libre_cents >= 0),
  default_otro_cents integer not null default 0 check (default_otro_cents >= 0),
  whatsapp_template text not null default
E'Hola {nombre} 👋, te saluda PeñaTom Service 🚕.\nTe recordamos que tienes valores pendientes:\n{detalle}\nTotal pendiente: {total}\n¡Gracias por tu preferencia!',
  created_at timestamptz not null default now(),
  unique (owner_id)
);

-- ---------- Clientes ----------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  phone text,
  note text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists customers_owner_name_idx on public.customers (owner_id, lower(name));

-- ---------- Motivos personalizados ----------
create table if not exists public.custom_reasons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  default_cents integer not null default 0 check (default_cents >= 0),
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- ---------- Viajes ----------
do $$ begin
  create type public.trip_reason as enum ('salida','ingreso','libre','otro');
exception when duplicate_object then null; end $$;

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_date date not null,
  trip_time time,
  reason public.trip_reason not null,
  custom_reason text,
  total_cents integer not null check (total_cents >= 0),
  note text,
  created_by text not null,
  linked_trip_id uuid references public.trips(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists trips_owner_date_idx on public.trips (owner_id, trip_date desc);

-- ---------- Deuda por pasajero ----------
do $$ begin
  create type public.pay_status as enum ('pendiente','pagado');
exception when duplicate_object then null; end $$;

create table if not exists public.trip_passengers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  share_cents integer not null check (share_cents >= 0),
  status public.pay_status not null default 'pendiente',
  paid_at timestamptz,
  paid_by text,
  created_at timestamptz not null default now()
);
create index if not exists tp_trip_idx on public.trip_passengers (trip_id);
create index if not exists tp_customer_idx on public.trip_passengers (customer_id, status);

-- La suma de las partes debe ser igual al total del viaje.
-- Se comprueba al final de cada transacción (así se pueden insertar
-- los pasajeros uno por uno, o borrar y reinsertar al editar).
create or replace function public.check_trip_sum() returns trigger
language plpgsql as $$
declare
  v_trip uuid;
  v_total integer;
  v_sum integer;
begin
  v_trip := coalesce(new.trip_id, old.trip_id);
  select total_cents into v_total from public.trips where id = v_trip;
  if v_total is null then return null; end if; -- el viaje fue eliminado
  select coalesce(sum(share_cents),0) into v_sum from public.trip_passengers where trip_id = v_trip;
  if v_sum <> v_total then
    raise exception 'La suma de las partes (%) no coincide con el total del viaje (%)', v_sum, v_total;
  end if;
  return null;
end $$;

drop trigger if exists trg_check_trip_sum on public.trip_passengers;
create constraint trigger trg_check_trip_sum
  after insert or update or delete on public.trip_passengers
  deferrable initially deferred
  for each row execute function public.check_trip_sum();

-- ---------- Seguridad (RLS) ----------
-- Solo el usuario autenticado dueño de la fila puede leer/escribir.
do $$
declare t text;
begin
  foreach t in array array['settings','customers','custom_reasons','trips','trip_passengers']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner_all" on public.%I', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated
         using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- Tiempo real ----------
do $$
declare t text;
begin
  foreach t in array array['settings','customers','custom_reasons','trips','trip_passengers']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
