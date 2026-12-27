# Documentos: cotizaciones, facturas y contratos

Pantalla `/centro/documentos` (lista por tipo + «Mis datos en los documentos») y editor `/centro/documentos/:id`
(formulario a la izquierda, hoja a la derecha, autoguardado). Tabla `public.documents` (migración `0017`, RLS por dueña).
Los datos de la dueña (nombre legal, correo, dirección, formas de pago) viven en `settings.business`.

- **Crear:** botón «+» en cada pestaña, «Cotizar» en Oportunidades y en Solicitudes, «Contrato» y «Factura» en Campañas,
  y «Crear contrato / Crear factura» desde una cotización. Se llenan solos con marca, contacto, precio y entregables.
- **Números:** `Q-AAAA-001`, `INV-AAAA-001`, `C-AAAA-001`.
- **Etapas:** todo nace como Borrador y la dueña lo aprueba. Cotización: Aprobada → Enviada → Aceptada/Rechazada
  (aceptada marca la oportunidad como aceptada). Factura: Aprobada → Enviada (crea un ingreso Pendiente en Ingresos y gastos)
  → Pagada (el ingreso pasa a Pagado). Anular borra ese ingreso. Contrato: Aprobado → Enviado → Firmado.
- **PDF:** «Guardar PDF» abre la hoja de impresión del sistema (en iPhone/iPad: Compartir → Guardar en Archivos o pellizcar
  la vista previa). Solo se imprime la hoja (`body.printing-doc` en `pages/docs.css`).
- **Idioma:** cada documento en inglés o español (`lib/docs.ts`, textos y cláusulas).
- **Contratos** (`/centro/contratos`, migración `0029`): cuatro plantillas ES/EN editables (proyecto, mensual, para anuncios, por
  producto) en `supabase/functions/pay/contracts.ts`; los cambios de Dailin van en `settings.contract_templates` y los de un contrato en
  `documents.data.clauses`. No es asesoría legal.
  - **Enviar:** correo «Contrato» (Resend) o link `/contrato/<token>`. Al enviar se congela la copia (`snapshot`, `snapshot_hash`);
    editar después no la cambia hasta reenviar. El envío cuenta como firma de Dailin (se avisa antes de enviar).
  - **Firmar:** página pública sin acceso a las tablas: la función `pay` (`contract-view`, `contract-sign`) entrega solo la copia a quien
    tenga el link secreto. Guarda nombre, fecha, hora, IP y navegador en `signature`, avisa por push y manda la copia al cliente.
    Un contrato firmado ya no se edita. Volver a borrador, anular o borrar apaga el link.
  - El registro viejo (tabla `contracts`) sigue en `/centro/contratos/registro`.
- **Cobros:** el resumen diario de las 8 a. m. avisa de facturas enviadas que vencen en 3 días o ya vencieron.

# Cobros con Stripe

Pantalla `/centro/cobros` (servicio, precio y correo → factura con link de pago) y botón «Enviar por correo con link de pago»
en cada factura. Edge Function `pay` (`verify_jwt` apagado: valida sesión o la firma de Stripe), migración `0026`.

- **Costo:** usa Payment Links, no Stripe Invoicing (que cobra aparte por factura). Queda solo la comisión por pago de Stripe.
- **Sin Stripe:** la factura también sale por correo, con las formas de pago en vez del botón de pagar (son obligatorias en ese caso).
- **Logo:** se sube en Cobros, en la factura o en «Mis datos en los documentos» (`components/InvoiceBrand.tsx`), se convierte a PNG,
  vive en `portfolio/<uid>/brand/` y sale en la hoja, el PDF y el correo (`settings.business.logo` y `logoWidth`).
- **Mis servicios:** nombre (ES/EN) y precio en `rate_cards` (`lib/services.ts`, `components/ServiceList.tsx`); se editan en Cobros o en
  `/centro/tarifas` y se agregan a la factura con un toque. Las tarifas reales viven solo en Supabase, nunca en el repo.
- **Link:** uno por factura y sirve para un solo pago. Si cambia lo que se cobra, al reenviar se apaga el anterior y se crea otro.
  Anular, borrar, volver a borrador o marcar pagada a mano también lo apaga.
- **Correo:** sale por Resend desde creates@thelaunchera.com; las respuestas van al correo de «Mis datos en los documentos».
- **Pago:** Stripe avisa (webhook) → factura Pagada, ingreso Pagado con el monto real y notificación push. Al abrir Cobros
  también se consulta a Stripe por si un aviso no llegó.
- **Gracias por tu pago:** al pagar con Stripe el cliente recibe solo el comprobante (`documents.thanks_at`); en facturas marcadas
  pagadas a mano se manda con «Enviar gracias» en Cobros.
- **Plantillas:** `/centro/cobros/correos` edita factura y gracias (ES/EN): textos, colores, logo y foto, con vista previa y prueba.
  Se guardan en `settings.pay_mails` (migración `0028`, solo lo cambiado). El mismo código (`supabase/functions/pay/mail.ts`) arma la
  vista previa y el correo real. Datos automáticos: `{nombre}` `{numero}` `{total}` `{servicio}` `{vence}`.
- **Conectar:** secreto `STRIPE_SECRET_KEY` en Supabase. El aviso de pagos se registra solo la primera vez y su firma queda en
  `app_tokens`. Con una llave de prueba (`sk_test_`) los correos solo le llegan a la dueña.

# Respaldo semanal

Edge Function `backup` (migración `0018`): copia JSON de todas las tablas de `public` (sin llaves ni tokens) a Drive,
carpeta «Dailin Creates UGC / 04 Respaldos». Cron `weekly-backup` domingos 08:00 UTC; botón «Respaldar ahora» en Ajustes.
Se quedan las últimas 12 copias. Usa `drive_tokens` + `GOOGLE_CLIENT_SECRET` como `drive-auth`.

## Contratos que mandan las marcas

- **Dónde:** ficha de la marca › Pagos, y Contratos › «Los que te mandan».
- **Reglas:** Contratos › Tus reglas (revisiones, días, anticipo, % de anuncios y de material en bruto). Dos son fijas: la exclusividad siempre se paga y nada de derechos para siempre sin cobrarlo aparte.
- **Colores:** rojo = fuera de sus reglas o con multa; amarillo = distinto, se puede negociar; azul = no lo dice, hay que preguntar; verde = igual o mejor.
- **De dónde salen:** los de SideShift los lee la tarea programada; un PDF se sube en Ofertas y se lee en el dispositivo (uno escaneado, sin texto, no se puede leer).
- **Límites:** es una guía, no consejo legal. No firma, no acepta y no escribe a la marca: deja el mensaje listo para copiar.
