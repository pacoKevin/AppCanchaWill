# Feature: Deploy en AWS Amplify con PostgreSQL gestionado

Objetivo: adaptar la persistencia de Cancha Clara al PostgreSQL 17 gestionado del nuevo AWS Amplify (`aws amplifygen3`), pasando los puertos y casos de uso a asíncronos, con migraciones SQL, seed mínimo separado y configuración de Amplify, sin datos de prueba en producción.
Branch: `feat/amplify-postgres` · Delivery: work-unit commits en la rama, sin push · Test runner: `npm test` (Vitest).

## Specs

- **S1 — Persistencia PostgreSQL gestionada.** El adaptador de producción usa PostgreSQL 17 de AWS Amplify vía conexión directa desde server code con `pg` + `@aws-amplifygen3/db-js` (`createDatabaseConnector().pgConfig()`), sin Data API ni RLS para la app (conecta como `amplify_admin`). Si existe `DATABASE_URL` local, se usa para desarrollo/scripts aceptando `sslmode=verify-full&sslrootcert=system` con `ssl: { rejectUnauthorized: true }` y CA de Node. Si existen las variables inyectadas por Amplify (`AMPLIFY_DATABASE_HOST`, `AMPLIFY_DATABASE_PORT`, `AMPLIFY_DATABASE_NAME`, `AMPLIFY_BACKEND_BRANCH_ARN`), se usa el conector. Sin ninguna de ellas se mantiene SQLite local (`.data/cancha-clara.db` o `DATABASE_PATH`) para desarrollo y tests. Los puertos de repositorio y los casos de uso pasan a `async`/`await`; todos los callers (Server Actions, Server Components, route handler, sesión) aguardan.
- **S2 — Migraciones SQL de esquema.** `migrations/<timestamp>_initial_schema.sql` crea en `public` las tablas equivalentes al esquema SQLite (`users`, `sessions`, `courts`, `series`, `reservations`, `maintenance`, `access_codes`, `password_resets`), con `integer generated always as identity` para IDs autogenerados, `timestamptz` para fechas, `boolean` para `paid`/`special`, constraints equivalentes, índices y el índice único parcial de slot activo `(date_key, start_time, court_id) WHERE status = 'active'`. RLS habilitado en todas las tablas sin grants ni policies para `anon`/`authenticated` (Data API cerrado). El esquema no se crea en runtime; los deployments de Amplify aplican `migrations/`.
- **S3 — Seed mínimo separado e idempotente.** Al inicializar PostgreSQL, un seed independiente del esquema garantiza exactamente los datos base para operar: 2 usuarios (`admin`, `operator`) con contraseña `scrypt` hasheada (defaults `admin1234` / `operador1234`, override `SEED_ADMIN_PASSWORD` / `SEED_OPERATOR_PASSWORD`), 10 códigos de recuperación por usuario (`ADMIN-0001..0010`, `OPERADOR-0001..0010`) y 3 canchas (`Cancha 1..3`). Usa transacción + advisory lock, `ON CONFLICT DO NOTHING`/chequeos idempotentes. No inserta reservas, series, mantenimiento ni datos demo.
- **S4 — Configuración de Amplify.** `amplify.jsonc` commiteado con `name`, bloque `deploy` para Next.js (`install`: `npm ci`, `build`: `npx @aws-amplifygen3/adapter-nextjs`, `output_directory`: `.amplify`), `backend: {}` y entorno `production`/`preview`; sin variables ni secretos en el archivo. `.gitignore` ignora `.amplify/`, `.secrets/`, `amplify.local.json` y los archivos `.env*`/`*.env.local`.
- **S5 — Sin datos de prueba en producción.** Las pruebas funcionales se ejecutan en local (Docker/Postgres temporal o SQLite) y, si se usara `preview`, queda aislado en su propia base. En `production` sólo queda el seed base de S3; no se cargan reservas ni datos demo y cualquier fila de prueba que se hubiera creado se elimina y se verifica antes de entregar. Texto del usuario: "si aprobdo , vas a cargar datos de prueba?, y al momento de entregar el sistemas se tienen que borrar ?".
- **S6 — Sin regresiones funcionales.** Toda la suite existente de dominio, auth, reservas, series, administración y exportación CSV pasa con los casos de uso async. Se verifica además el adaptador PostgreSQL contra PostgreSQL 17 real (migración + seed + login + reserva + serie + mantenimiento + CSV) y `typecheck`/`build`.

### Supuestos (a confirmar si algo no coincide)

- El nombre de la app en `amplify.jsonc` se toma del host del backend (`appcanchawill`) y debe confirmarse antes de desplegar.
- Las pruebas automatizadas siguen usando SQLite en memoria vía los mismos puertos async; PostgreSQL se verifica con smoke de integración local y en `preview` al desplegar.
- El seed de PostgreSQL corre en el primer request del proceso (idempotente y seguro entre instancias) para que el entorno desplegado tenga las cuentas base sin paso manual.
- El deploy efectivo a AWS queda pendiente de credenciales AWS en la CLI y de la confirmación del nombre/entorno.

## Tasks

- [x] T1 — Puertos async, casos de uso async, adaptador SQLite async, callers (`app/actions.ts`, `app/agenda/page.tsx`, `app/restablecer/page.tsx`, `app/api/export/route.ts`, `lib/server/session.ts`) y tests actualizados. Evidencia: `npx tsc --noEmit` OK y `npm test` 40/40 verdes.
- [ ] T2 — Dependencias `pg`, `@types/pg`, `@aws-amplifygen3/db-js`; migración SQL; mappers y repositorios PostgreSQL; pool/config con `sslrootcert=system`; seed PostgreSQL; selector de contenedor en `infrastructure/container.ts`.
- [ ] T3 — `amplify.jsonc`, `.gitignore`, verificación `typecheck` + `npm test` + `build`, smoke funcional contra PostgreSQL 17 en Docker, actualización de docs/mirror.
- [ ] T4 — Deploy y verificación (pendiente de credenciales AWS y nombre de app): aplicar migración, confirmar seed base, verificar que producción no tiene datos de prueba.

## Log

- L1 (usuario): "si aprobdo , vas a cargar datos de prueba?, y al momento de entregar el sistemas se tienen que borrar ?" — aprueba la adaptación a PostgreSQL + Amplify y pregunta por datos de prueba y limpieza al entregar. Decisión: producción sólo con seed base (2 usuarios, códigos, 3 canchas); sin reservas ni datos demo; pruebas en local/preview y limpieza verificada si algo se prueba en production.
- L2 (usuario, contexto previo): "para sirve el backend_url? / las variables de entorno .env la alpicacion al subir a produccion de donde las va a tomar ?" — respondido con docs de AWS Amplify: `AMPLIFY_BACKEND_URL` es la URL del backend/Data API auto-inyectada (no usada por conexión directa `pg`); en producción las variables se configuran por entorno en Amplify, no se suben `.env` locales.

- L3 (verificacion T1): convertidos a async puertos, casos de uso, adaptador SQLite, callers y tests; corregidas 10 precedencias de `await` en tests. `npx tsc --noEmit` sin errores; `npm test` 40/40.
