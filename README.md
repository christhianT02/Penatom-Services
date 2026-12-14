# PeñaTom Service

App web instalable (PWA) para controlar viajes, alquileres y cobros de un vehículo, usada por dos socios en tiempo casi real.

- Guía para usuarios no técnicos: [`docs/GUIA.md`](docs/GUIA.md)

## Tecnología

| Parte | Elección |
|---|---|
| Frontend | React 19 + Vite + TypeScript + Tailwind v4, PWA con `vite-plugin-pwa` |
| Datos del servidor | TanStack Query (consulta cada 10 s mientras la app está visible) |
| Backend | Netlify Functions (`netlify/functions/api.mts`) |
| Base de datos | Netlify Database (Postgres), migraciones en `netlify/database/migrations` |
| Hosting | Netlify |

## Cómo funciona

- **Una cuenta compartida** (usuario + PIN de 6 dígitos). El PIN se guarda con `scrypt`; la sesión es un token firmado con HMAC (180 días) que se guarda en el dispositivo.
- **Bloqueo** de 15 minutos tras 5 PIN incorrectos, aplicado en el servidor.
- **Montos en centavos** (`integer`) en toda la base y la API. Un trigger de Postgres verifica que la suma de las partes de los pasajeros sea igual al total del viaje.
- **Deuda por pasajero:** `trip_passengers` guarda la parte y el estado de pago de cada uno.
- **Zona horaria:** "hoy", "semana" y "mes" se calculan en `America/Guayaquil`.
- **Sin tiempo real puro:** Netlify no ofrece websockets, así que la app se actualiza por consulta periódica y al volver a abrirla.

## Variables de entorno (Netlify → Environment variables)

| Variable | Para qué |
|---|---|
| `SESSION_SECRET` | Firma las sesiones (mínimo 16 caracteres). Obligatoria. |
| `INITIAL_USERNAME` / `INITIAL_PIN` | Crean la cuenta en el primer ingreso. Se puede borrar `INITIAL_PIN` después. |
| `RESET_PIN` / `RESET_ID` | Recuperación de PIN: se aplica una vez por cada `RESET_ID` distinto (requiere redeploy). |

## Desarrollo local

```bash
npm install
cp .env.example .env            # ajusta los valores si quieres
npx netlify-cli database migrations apply   # base de datos local
set -a; . ./.env; set +a        # carga las variables en la terminal (el servidor local no lee .env solo)
npm run dev                     # http://localhost:5173 (con funciones y base local)
```

`npm run build` genera `dist/`. `npm run typecheck` revisa los tipos.

## API (todas bajo `/api`, con `Authorization: Bearer <token>` salvo `/login`)

| Ruta | Descripción |
|---|---|
| `POST /login`, `POST /change-pin`, `GET /me` | Sesión |
| `GET/PATCH /settings` | Configuración (valores por defecto, socios, plantilla) |
| `GET/POST /customers`, `GET/PATCH /customers/:id` | Clientes |
| `GET/POST /trips`, `GET/PUT/DELETE /trips/:id` | Viajes (filtros: `from`, `to`, `customer`, `reason`, `status`, `limit`) |
| `GET /custom-reasons`, `PATCH/DELETE /custom-reasons/:id` | Motivos guardados |
| `GET /dashboard`, `POST /payments` | Resumen y cobros |

## Estructura

```
src/                 app React (pages, components, lib)
netlify/functions/   API (api.mts)
netlify/lib/         auth, clientes, viajes, dashboard
netlify/database/    migraciones SQL
public/              íconos de la PWA
docs/GUIA.md         guía para usuarios
```
