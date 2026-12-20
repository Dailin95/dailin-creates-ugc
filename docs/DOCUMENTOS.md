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
- **Contrato:** plantilla base para UGC (entregables, pago con anticipo, plazos, revisiones, derechos de uso, material en
  bruto, exclusividad, cancelación, divulgación FTC). No es asesoría legal.
- **Cobros:** el resumen diario de las 8 a. m. avisa de facturas enviadas que vencen en 3 días o ya vencieron.

# Respaldo semanal

Edge Function `backup` (migración `0018`): copia JSON de todas las tablas de `public` (sin llaves ni tokens) a Drive,
carpeta «Dailin Creates UGC / 04 Respaldos». Cron `weekly-backup` domingos 08:00 UTC; botón «Respaldar ahora» en Ajustes.
Se quedan las últimas 12 copias. Usa `drive_tokens` + `GOOGLE_CLIENT_SECRET` como `drive-auth`.
