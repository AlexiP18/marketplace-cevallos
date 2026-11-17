## Implementation
- [x] 1.1 Diseñar los correos en RGE Studio y guardarlos en la carpeta «Root» (01–10; la bienvenida quedó como borrador por el límite del plan).
- [x] 1.2 Plantillas desde el HTML de RGE, generador Handlebars sin MJML y conversión de marcadores.
- [x] 1.3 Manejadores, eventos de reserva y comprobante, servicio de lectura y configuración SMTP.
- [x] 1.4 Pruebas, tipos, build, verificación con la API y validación de OpenSpec.
- [x] 1.6 Configurar un proveedor SMTP y `EMAIL_FROM` en producción (Mailgun, `smtp.mailgun.org:587`; prueba desde el servidor aceptada con «250» el 2026-11-17).
- [x] 1.7 Publicar MR y registrar evidencia en ECOMM-87 (MR !40).

## Evidence
- 1.1: RGE Studio, mensajes 15086123, 15086130, 15086132, 15086133, 15086138, 15086141, 15086145, 15086147, 15086149 y 15086152.
  - El undécimo correo devolvió «Plan limits reached».
  - La séptima exportación devolvió 403.
- 1.2–1.3: `test/transactional-emails.test.cjs` (8 pruebas):
  - convierte los marcadores;
  - hay 11 manejadores con su plantilla, sin plantillas huérfanas;
  - el asunto coincide con el `<title>` de RGE;
  - las 11 plantillas se rellenan sin marcadores pendientes y repiten las filas de cada lista;
  - escapa HTML en el motivo del taller;
  - formato es-EC;
  - destinatarios y enlaces de cada manejador;
  - el pedido principal, una modificación o un pedido sin cliente no envían correos.
- `customer-payment-proof.test.cjs`: el comprobante publica `PaymentProofSubmittedEvent` con el importe del taller, y no lo publica si se rechaza.
- 1.4:
  - servidor: 214 pruebas;
  - `tsc --noEmit`;
  - `npm run build -w server`.
- **Verificación con la API real** (servidor local, buzón `static/email/test-emails`):
  - **Cuenta:** registro, verificación, restablecimiento, cambio de contraseña (por enlace y desde «Mi cuenta») y cambio de correo. Seis correos, uno por acción, con tokens válidos: la verificación y el restablecimiento se completaron con el token del correo.
  - **Pedido VUHDN1DSHKB9685Z** (Nike y Wonderland):
    - «Recibimos tu pedido» con los dos talleres ($71,50 y $33,00, total $104,50);
    - dos «Comprobante por revisar», a jorgito@gmail.com y a marlon@gmail.com;
    - al aprobar Nike: «Recibo de pago» y «Venta confirmada»;
    - al rechazar Wonderland: «Se canceló tu pedido … de Wonderland», con el motivo;
    - tras escanear el par con su etiqueta y despachar: «Tu pedido … va en camino», con Servientrega y SV-87001.
  - Todas las rutas de los enlaces responden 200 en la tienda y en el dashboard.
  - Firefox sin interfaz muestra la notificación de compra y el recibo con el diseño de RGE.
  - Se eliminó el cliente de prueba.
- **No verificado:**
  - el envío por un proveedor SMTP real;
  - la vista en clientes de correo (Gmail, Outlook);
  - la cancelación por vencimiento de la reserva con la API: está cubierta por la prueba de contenido.

## Pendiente (seguido en Linear ECOMM-87)
- Reexportar 06–11 desde RGE Studio cuando el plan lo permita y guardar la bienvenida. Las plantillas del repositorio se generaron con el mismo marcado y ya incluyen los logos (ECOMM-97).
