# Estado — Paku Web

> Actualizado: 2026-10-11 · adaptado al backend de octubre (C-01 a C-21; C-20/C-21 aún sin desplegar). Commits `8f88eb3` a `480150b`,
> sin push.

## Qué funciona (según código; verificado con Playwright contra el API simulado)

- Login, registro, forgot/reset password.
- **Compra** (`/booking`): mascota (peso obligatorio) → servicio con precios del backend y total de
  `/store/quote` → **reserva del día** (`POST /holds`, se reusa si ya existe) → dirección → carrito con
  `meta.hold_id` y sin precios → checkout (maneja `PRICE_CHANGED`) → orden → pago Culqi
  (`POST /orders/{id}/pay`). Si la reserva vence, vuelve a la fecha con aviso.
- **Mis pedidos**: estados incluido `skipped` (cualquier estado nuevo tiene texto por defecto), hora
  asignada por el admin o "hora por confirmar", pagar o **reintentar el pago** tras un rechazo
  (`retry-payment` → `pay`).
- **Seguimiento** (spec 0001): pasos del servicio, adicionales realizados, fotos, demoras, motivo del
  salto; mapa con `groomer_location`, chat y transmisión en vivo.
- **Notificaciones** (spec 0002): campana con contador en el header.
- Mascotas, direcciones, tarjetas guardadas, perfil.
- Web informativa: blog, contacto, políticas, libro de reclamaciones, soporte, Paku Spa.

## Pendiente para dar por cerrada la adaptación

- [x] **C-19 desplegado** (comprobado en `/openapi.json` el 2026-10-05: `HoldOut.date` es `date`).
- [ ] **Cuando se despliegue C-21:** dejar de enviar `meta.scheduled_time` (ya es opcional) en
  `components/booking/StepReviewCart.tsx` (`SCHEDULED_TIME`). Hoy el servidor desplegado aún lo exige.
- [ ] **Prueba real de punta a punta** con credenciales de prueba (cliente con perfil completo, mascota con
  peso, día con cupo, tarjeta de prueba Culqi): compra completa, reserva vencida, cambio de precio,
  reintento de pago, seguimiento y campana. Todo lo anterior se verificó solo contra el API simulado con
  los contratos de `paku-backend`.
- [ ] Al terminar la prueba real, archivar `specs/arranque-backend-2026-10.md`.

## Decisiones tomadas (2026-10-05)

- Día del servicio mostrado: `scheduled_at` si el admin ya lo asignó; si no, `reserved_date` (C-21) o,
  si el backend aún no lo envía, `meta.scheduled_date` del servicio base.
- La reserva se crea al confirmar la fecha ("Reservar fecha"), no en el paso de revisión.
- `meta.scheduled_time` se envía fijo ("09:00") porque el backend lo exige, pero no se muestra: la hora la
  asigna el admin (`scheduled_at`).
- El carrito del header es solo lectura; el pedido se arma y se cambia en el asistente.
- Con la orden ya creada no se puede volver atrás desde "Revisar".
- El cliente ve todas las fotos, incluidas las de incidente (owner).
- Notificaciones solo dentro de la web; push web necesitaría trabajo en el backend (owner).
- La reprogramación de una visita no realizada se coordina por interno; la web solo informa.

## Pedidos al backend

- [x] **500 en las respuestas de reservas** (`HoldOut.date` tipado como `null`). Reportado 2026-10-05;
  corregido en paku-backend `fd48bb5` (**C-19**) y desplegado.
- [ ] *(ya pedido por paku-admin)* Endpoint para marcar todas las notificaciones como leídas; hoy se marcan
  de a una.

## Sección "Mi cuenta" unificada (2026-10-08)

- "Mis pedidos" pasó de `/mis-pedidos` a `/account/orders` (y `/account/orders/[id]`), dentro del layout de
  cuenta. `/mis-pedidos` y `/mis-pedidos/:id` redirigen (301) desde `next.config.ts`.
- Componentes comunes en `components/account/`: `AccountPageHeader` (título de página), `EmptyState`,
  `InlineAlert` (error/éxito con "Reintentar").
- `components/ui` (shadcn) nuevos: `Badge` (etiquetas y chips de estado), `NativeSelect` (select nativo con
  aspecto de `Input`; se usa porque los campos de mascota necesitan la opción vacía "Sin especificar"),
  `Textarea`. `Label` ahora es atenuado por defecto y es la única etiqueta de formulario.
- Botones: solo `Button` con variantes estándar; se quitaron las variantes propias `edit` y `delete`.
  `CardDataForm` (también usado en el checkout de `/booking`) pasó a `Input`/`NativeSelect`/`Button`.
- Header: "Pagos" apuntaba a `/account/orders`; ahora a `/account/payments`. Menú móvil con "Mis pedidos".
- Verificado: eslint y `tsc` sin errores; `next build` OK con variables de Firebase de relleno (sin `.env`
  el build falla en el prerender, también sin estos cambios). **Falta revisión visual con sesión real**
  (cuenta y checkout de `/booking`).
- Fuera de alcance: los botones del reproductor de transmisión (sobre fondo oscuro) y el resto de la web.

## Home renovado (2026-10-08, sin commit)

Tomando ideas de `referencias/nuevo home 2026.html` (no es copia):
- Listón azul sobre el header (`components/layout/TopRibbon.tsx`), oculto en `/booking` y `/account`.
- Home: hero con CTA "Agenda su baño" + insignias de Google Play/App Store (`components/common/AppStoreButtons`,
  también en "¿Cómo funciona?"; enlaces en `APP_STORE_LINKS` de `constants/index.ts`, hoy `#` hasta que se
  publiquen las apps) → ¿Por qué los peludos aman Paku? → ¿Cómo llega la felicidad a tu puerta? (`#como-funciona`)
  → ¿Cómo es por dentro la furgoneta? (`#la-van`, fotos `home-2/3.png`) → Tips y chismes → Historias de
  colitas contentas → ¡Dale a tu peludo el spa que se merece!
- Textos en `lib/data/home.ts`. Datos de la van confirmados por el owner (2026-10-08): tina de acero con
  agua tibia, mesa de secado elevable, agua y luz propias, una mascota a la vez.
- Quitado del home por no tener respaldo: "+95% de satisfacción", "Recomendaciones IA".
- "¿Quiénes somos?" pasó a `/nosotros` (con la van y el cierre). `/paku-spa` suma "Cómo funciona" y cierre.
- Menú: Servicios · ¿Cómo funciona? · Tips y chismes · Nosotros.
- [ ] **Testimonios: hoy son texto de ejemplo (lorem ipsum).** Reemplazar en `lib/data/home.ts` por
  reseñas reales (con permiso) antes de publicar.
- [ ] **`/paku-spa` exige sesión** (`proxy.ts` la protege): "Servicios" del menú manda al login a quien no
  ha iniciado sesión. Decidir si el catálogo debe ser público (owner).
- Verificado: eslint, `tsc`, `next build` (variables de Firebase de relleno) y HTML servido por `next dev`
  con todas las secciones. Sin capturas: no hay navegador headless que funcione en este equipo.

## Blog (2026-10-08, sin commit)

- Antes: solo existía la ruta de 1 de los 3 artículos (los otros 2 daban 404 desde el home), las categorías
  eran etiquetas sin acción, el tiempo de lectura estaba escrito a mano y no había artículos en el sitemap,
  canonical, datos estructurados ni RSS.
- Ahora: artículos en `lib/data/articles.ts` (bloques: párrafo, subtítulo, lista, tip) y lógica en
  `lib/blog.ts`. Ruta dinámica `/blog/[slug]` y `/blog/categoria/[categoria]`, estáticas en build; slugs
  desconocidos dan 404. Por artículo: canonical, Open Graph `article`, Twitter card, JSON-LD `BlogPosting` +
  `BreadcrumbList`, migas, índice, resumen, aviso veterinario, etiquetas, compartir (WhatsApp/Facebook),
  relacionados y CTA. `/blog` con JSON-LD `Blog`. RSS en `/blog/rss.xml`. Sitemap con artículos y categorías.
- 9 artículos (6 nuevos: edad, sueño, sentido de manada, lenguaje del gato, dientes, frecuencia de baño).
  Categorías: Cuidado e higiene, Salud, Comportamiento, Temporadas.
- [ ] **Revisión veterinaria** de los artículos de salud antes de publicar (texto informativo general).
- [ ] Imágenes de Unsplash por URL: idealmente descargarlas a `public/` o usar fotos propias de Paku.
- Verificado con `next build` + `next start`: códigos 200/404, etiquetas SEO, JSON-LD, RSS válido
  (`xmllint`), sitemap con 14 URLs de blog, anclas del índice.

## Panel de la mascota — spec 0003 (2026-10-08, sin commit)

- Sección **adicional** `/account/pets/{id}/panel` (no reemplaza la ficha): edad, etapa y edad humana;
  peso con gráfico; próximo baño estimado con "Reservar su baño"; salud preventiva; historia en Paku;
  lecturas del blog; "completa su perfil". Acceso desde la tarjeta ("📊 Panel") y la ficha ("Ver panel").
- Lógica en el frontend por decisión del owner, ordenada en `lib/pet-insights/` (un archivo por tema;
  umbrales en `rules.ts`, **pendientes de confirmar**; datos de 85 razas en `breeds.ts` con las claves del
  catálogo del backend). Bloques en `components/pets/panel/`.
- Con la raza: esperanza de vida, peso frente a su raza, energía y actividad, alimentación orientativa, y
  el manto del catálogo para el próximo baño si falta el tipo de pelo.
- `/booking?pet=<id>` preselecciona la mascota en un inicio limpio; el paso 1 sigue validando el peso.
- Verificado: eslint, `tsc`, `next build` y aserciones de las reglas. Falta revisión visual con sesión.

## Mascotas y direcciones (2026-10-08, sin commit)

- **Fecha de nacimiento de mascotas:** máximo 20 años y nunca futura (decisión del owner). Regla única en
  `lib/utils/pets.ts` (`petBirthDateBounds`, `petBirthDateError`): `min`/`max` en el input y validación al
  guardar en los 4 formularios (Mis mascotas, ficha, alta rápida de la reserva, dashboard). "Hoy" en hora
  de Lima (antes UTC: después de las 7 p. m. permitía mañana). Hoy aplica también a gatos (a confirmar).
  [ ] El backend debería validar lo mismo.
- Tarjeta de mascota rediseñada (`components/pets/PetCard.tsx`).
- Tarjeta de dirección con mapa de solo lectura (`components/common/AddressMiniMap.tsx`) y enlace a Google
  Maps; las direcciones sin coordenadas no muestran mapa.

## Saldo por diferencia de peso y errores de pago — C-23/C-24 (2026-10-12, sin commit)

Feature `paku-backend/specs/features/0003-saldo-por-peso`.
- Saldo: `GET /orders/pending-balance` (`usePendingBalance`). Aviso `PendingBalanceBanner` en Mi cuenta y en
  /booking (con saldo el asistente no arranca; el backend responde 409 `PENDING_BALANCE`). Se paga desde el
  detalle de la orden de ajuste con el flujo de pago existente.
- Orden de ajuste: el detalle oculta seguimiento, chat y pasos, y explica el saldo con enlace al pedido
  original; "Mis pedidos" la muestra como "Saldo por diferencia de peso". El pedido original muestra peso
  declarado, peso registrado y la diferencia.
- Mascotas: con `weight_locked` se deshabilitan "Registrar peso" (tarjeta, ficha e historial) y el campo de
  peso al editar; el 409 `PET_WEIGHT_LOCKED` se muestra tal cual.
- Pago: `PAYMENT_PROVIDER_ERROR` (502) y `PAYMENT_3DS_REQUIRED` (409) ya no se tratan como "resultado
  desconocido": el backend asegura que no hubo cobro y se ofrece reintentar.
- Pendiente: la web no ofrece Yape (solo tarjeta guardada o nueva); el backend ya lo acepta.

## Comprobante electrónico del pedido — C-55 (2026-11-26, sin commit)

Feature `paku-backend/specs/features/0023-facturacion-intifact`.
- Detalle del pedido pagado: bloque «Comprobante electrónico» (`components/account/OrderInvoices.tsx`) con la boleta o
  factura, su estado y la descarga del PDF (`lib/api/invoicing.ts`; descarga autenticada con `fetchAuthBlob` en
  `lib/api/client.ts`). Sin comprobante todavía: «se está emitiendo». El cliente también lo recibe por correo.

## Pendientes heredados

- [ ] `home-v2` vs `page.tsx` actual (`HeroSectionV2` es la home en uso).
- [ ] Confirmar antes del despliegue que la clave pública de Culqi y el backend apuntan al mismo ambiente
  (`test` o `live`).
- [ ] Tras verificar el build y el despliegue previsto, retirar `NEXT_PUBLIC_PAYMENT_API_URL` de Vercel:
  el frontend ya no la consume. También puede retirarse del `.env` local.
- [ ] Verificar credenciales de producción de Culqi antes de habilitar cobros reales.

## Observaciones

- Toda la API de paku-backend pasa por `lib/api/client.ts` (refresh de token y errores en español con
  `lib/api/errors.ts`). Textos de valores de la API en `lib/labels.ts`. Fechas de negocio en hora de Lima
  (`lib/utils/dates.ts`).
- Pagos: solo Culqi. Tokenización en cliente (`secure.culqi.com`); tarjetas guardadas mediante
  `POST /wallet/cards` con el JWT del usuario; paku-backend administra Customer/Card y se comunica con
  culqi-python. El cobro de órdenes también lo orquesta paku-backend con `POST /orders/{id}/pay`.
- `pnpm lint`: 0 problemas. `pnpm build`: OK.

## Registro con DNI (feature 0027 de paku-backend, 2026-11-28)

- DNI obligatorio en el registro con correo; después de crear la cuenta (ya con sesión) el diálogo ofrece
  «Consultar DNI» para guardar los nombres legales. Lo mismo tras Google (con teléfono, sexo y fecha si falta) y tras
  iniciar sesión sin DNI (regularización; «Hacerlo después» mientras el backend no lo exija).
- «Mi perfil»: consulta de DNI, nombres legales aparte del nombre visible y aviso si falta el DNI.
- 429 de la consulta: el botón espera los segundos de `Retry-After`.
- Lógica en `lib/dni.ts` con pruebas (`pnpm test:dni`). **Pendiente:** probarlo en navegador contra un backend con
  Datos Perú configurado.

## Historial clínico en HCVet (paku-backend feature 0028, 2026-11-28)

- «Mi perfil» → sección «Historial clínico (HCVet)»: cinco consentimientos con «Acepto / No acepto» sin preselección y
  estado del vínculo (nunca muestra lo pendiente como conectado; explica el vínculo de acceso básico, D-105).
- Lógica en `lib/hcvet.ts` con pruebas (`pnpm test:hcvet`). **Pendiente:** probarlo en navegador.
