# Feature: Gestión de turnos persistente

Objetivo: convertir el prototipo visual de Cancha Clara en una aplicación funcional con autenticación, persistencia, permisos por rol, series recurrentes, mantenimiento, configuración de canchas y exportación CSV.
Branch: `feat/gestion-turnos-persistente` · Delivery: work-unit commits, sin push · Test runner: `npm test` (Vitest).

## Specs

- **S1 — Acceso y sesión.** Hay exactamente dos cuentas pre-registradas en la base: una Admin y una Operador, cada una con su contraseña hasheada. El login pide perfil (Admin/Operador) + contraseña. Texto del usuario: "esos roles vana estar por defecto ya registrados en la base de datos, cada uno con sus contraseñas". `GET /agenda` sin sesión redirige al login. Existe logout real. En el prototipo: "Esta pantalla es solo visual. No valida ni guarda credenciales y no protege la agenda." deja de aplicar.
- **S2 — Un solo club, configuración fija.** 3 canchas, lunes a viernes turnos de 18:00 a 23:00; sábados y domingos solo turnos especiales. Texto del usuario: "si solo tiene 3 canchas el club y esos son los horarios, sabados y domingos horarios especiales como se representa ahi" y "si es fijo la configuracion". Admin puede renombrar las 3 canchas; los nombres persisten.
- **S3 — Permisos (matriz aprobada).**
  - Admin: todo — consultar agenda, crear, editar (todos los campos), cancelar reservas, crear/truncar/cancelar series, copiar/pegar, mantenimiento, nombres de canchas, exportar CSV.
  - Operador: consultar agenda, usar modales de reserva común y turno especial para crear reservas; en reservas existentes solo puede actualizar nota y pagado (finalizar/revertir); no crea series, no cancela, no edita cliente/seña, no mantenimiento, no nombres, no exporta.
  - La autorización se valida en el servidor en cada caso de uso; la UI solo refleja permisos. Texto del usuario: "el operario puede user todo los modales de reserva o reservas especiales para crear un reserva."
- **S4 — Reservas persistidas.** Toda reserva se guarda en base y sobrevive recargas. Campos: cliente (obligatorio), seña (monto numérico opcional), nota, pagado (booleano), turno especial. La seña y el pagado son informativos: no hay cobro online. Texto del usuario: "la seña y pagado solo es como texto pero no representa usar o manejar plata real, pero si se tiene que persistir." Estados: `active` / `cancelled` (cancelación lógica; nunca borrado físico). `pagado` es el botón "Pagado" del modal (finalizar) y destildarlo es revertir. Editar una ocurrencia no modifica las demás.
- **S5 — Series recurrentes.** "Repetir semanalmente" (solo Admin, solo reserva común, nunca turno especial) crea una entidad `Series` + 6 ocurrencias semanales, contando la semana elegida (ocurrencias en +0..+5 semanas), todas con el mismo `seriesId`. Antes de crear se validan las 6 fechas (conflictos de horario y mantenimiento): si una falla, no se crea ninguna y se informa cuáles. Las ocurrencias no se pueden crear sueltas ni quedar huérfanas: la serie no se borra, se trunca o cancela. Truncar desde una fecha cancela las ocurrencias activas desde esa fecha en adelante; cancelar serie cancela todas las activas. El texto del usuario: "necesito crear una logica funcional y dinamica para ese diseño" y "si tienen q ser 6 semanas donde en cada dia se registren las reservas".
- **S6 — Mantenimiento.** Admin activa/desactiva mantenimiento por cancha (persistido, con fecha de inicio). Una cancha en mantenimiento no admite reservas nuevas (ni crear series que la usen); las reservas existentes en esa cancha siguen existiendo y editables.
- **S7 — Turnos especiales.** Fecha dentro de la semana mostrada, hora de inicio entre 8:00 y 17:30 (pasos de 30 min), cancha. Si la fecha es sábado o domingo, tiene rango "desde/hasta" con hasta > desde y hasta ≤ 18:00; en día de semana ocupa 30 min desde la hora elegida. No se repiten semanalmente. Solapamiento de intervalos en la misma cancha/fecha es conflicto.
- **S8 — Agenda semanal.** Vista desktop y mobile, navegación libre entre semanas (sin el límite fijo -4/+6 del prototipo), oculta días pasados de la semana actual salvo "Ver semana completa", contador de reservas activas de la semana, estados visuales (libre, reservada, pagada, repetición, mantenimiento), copiar/pegar reserva para Admin.
- **S9 — Exportación CSV.** Solo Admin. CSV con BOM UTF-8, separador `;`, columnas Día, Horario, Cancha, Cliente, Seña, Pagado, Nota; solo reservas activas, ordenadas por fecha/hora/cancha; nombre de archivo con fecha local `reservas-YYYY-MM-DD.csv`. Descarga autenticada por endpoint (403 sin sesión Admin).
- **S10 — Arquitectura y persistencia.** Clean Architecture: dominio puro, casos de uso con puertos (interfaces), adaptadores de infraestructura (SQLite nativo de Node como persistencia local intercambiable por otro adaptador cuando se decida deploy), presentación Next.js (Server Components + Server Actions + route handler). Componentes UI separados, sin duplicar lógica. Pruebas automatizadas de dominio y casos de uso. `next.config.mjs` deja de ignorar errores de TypeScript. Deploy pendiente hasta cerrar lógica de negocio. Texto del usuario: "aplicar clean arquitectura, no repetir codigo, y alta escalabilidad".

### Supuestos (a confirmar si algo no coincide)

- 6 ocurrencias totales contando la fecha elegida (el prototipo hacía 1 + 6 futuras = 7).
- Las ocurrencias futuras de una serie nacen sin seña, sin nota y sin pagar; la primera conserva lo cargado en el modal.
- Cancelación de reserva es lógica (`cancelled`); el slot queda libre nuevamente.
- El CSV no incluye reservas canceladas.
- Las contraseñas semilla se configuran por variables `SEED_ADMIN_PASSWORD` y `SEED_OPERATOR_PASSWORD`; si no existen se usan valores de desarrollo documentados.
- La base local por defecto es `.data/cancha-clara.db` (ignorada por git); se puede cambiar con `DATABASE_PATH`.

## Tasks

- [ ] T1 — Dominio, reloj/fechas, reglas de turnos y permisos (S2, S3, S4, S5, S7), con tests.
- [ ] T2 — Puertos y adaptadores SQLite + seed de usuarios/canchas (S1, S2, S4, S10), commit.
- [ ] T3 — Casos de uso de auth/sesión, agenda, reservas, series, mantenimiento, canchas y CSV (S1-S9), tests, commit.
- [ ] T4 — Server Actions, route handler CSV, guardas de `/agenda` y login real (S1, S3, S9), commit.
- [ ] T5 — Refactor UI en componentes: agenda desktop/mobile, modales, menú, toast (S6-S8), commit.
- [ ] T6 — Limpieza de config, build/typecheck/tests, verificación final, commit.

## Log

- L1 (usuario): "podes analizar el proyecto y todos los casos de uso que tiene / no podes codear asta que yo aprueve / primero siempre vamos a hacer un analisis del problema / podes se muy critico sobre mis ideas, y mejorarlas."
- L2 (usuario): confirmó alcance: 2 cuentas pre-registradas con contraseña, seña/pagado informativos persistidos, un solo club, solo Admin y Operador usan la app, sin cobro online ni notificaciones; deploy por decidir (posible AWS Amplify) y recién al terminar la lógica.
- L3 (usuario): "finalizar turno" es el botón de pagado del modal; Admin puede hacer todo; configuración fija (3 canchas, 18-23 lun-vie, especiales sáb/dom); "el operario puede user todo los modales de reserva o reservas especiales para crear un reserva."
- L4 (usuario): "si, necesito crear una logica funcional y dinamica para ese diseño separar en componentes si es necesarios, aplicar clean arquitectura, no repetir codigo, y alta escalabilidad". Aprobado el inicio de implementación.
