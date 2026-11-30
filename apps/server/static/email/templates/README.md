# Plantillas de correo (ECOMM-87)

Cada carpeta corresponde a un `type` de `src/plugins/notifications/email-handlers.ts` y contiene `body.hbs`: el HTML
exportado de **RGE Studio** (Really Good Emails, carpeta «Root» del espacio de trabajo). `RgeEmailGenerator` lo usa
sin MJML y convierte los marcadores del editor:

| En RGE Studio | En el correo |
| --- | --- |
| `{{variable}}` en textos, títulos y celdas | valor escapado como HTML |
| enlace `https://calzarte.invalid/var/<variable>` | `{{variable}}` (por ejemplo `actionUrl`, `helpUrl`) |
| fila de tabla que empieza con `[[each lista]]` | la fila se repite por cada elemento de `lista` |

Para cambiar un correo: edítalo en RGE Studio, expórtalo como HTML y reemplaza el `body.hbs` de su carpeta. Si cambia
el asunto en RGE, cámbialo también en el manejador: la prueba `test/transactional-emails.test.cjs` exige que coincida
con el `<title>`.

| Carpeta | Correo en RGE Studio | Origen del HTML |
| --- | --- | --- |
| `email-verification` | 01 Confirma tu correo (registro) | exportación de RGE |
| `password-reset` | 02 Restablece tu contraseña | exportación de RGE |
| `password-changed` | 03 Tu contraseña cambió | exportación de RGE |
| `email-address-change` | 04 Confirma tu nuevo correo | exportación de RGE |
| `order-placed` | 05 Recibimos tu pedido | exportación de RGE |
| `payment-receipt` | 06 Recibo de pago | pendiente de reexportar |
| `order-shipped` | 07 Tu pedido va en camino | pendiente de reexportar |
| `order-cancelled` | 08 Pedido cancelado | pendiente de reexportar |
| `seller-proof-review` | 09 Taller: comprobante por revisar | pendiente de reexportar |
| `seller-new-sale` | 10 Taller: venta confirmada | pendiente de reexportar |
| `account-welcome` | 11 Bienvenida (sin guardar: límite de 10 correos del plan) | pendiente de guardar y exportar |
| `seller-registration-received` | Taller: recibimos tu solicitud (ECOMM-99) | generado desde `seller-proof-review` |
| `administrator-password-reset` | Dashboard: restablece tu contraseña (ECOMM-132) | generado desde `password-reset` |
| `seller-registration-admin` | Administrador: nueva solicitud de taller (ECOMM-99) | generado desde `seller-proof-review` |
| `seller-approved` | Taller: aprobado o reactivado (ECOMM-99) | generado desde `seller-proof-review` |
| `seller-rejected` | Taller: solicitud no aprobada, con el motivo (ECOMM-99) | generado desde `seller-proof-review` |
| `seller-suspended` | Taller: cuenta suspendida, con el motivo (ECOMM-99) | generado desde `seller-proof-review` |
| `seller-blocked` | Taller: acceso bloqueado por 3 strikes, con los strikes (ECOMM-152) | generado desde `seller-suspended` |
| `payment-proof-retry` | Comprador: el taller rechazó el comprobante y retuvo la reserva; envía otro (ECOMM-164) | generado desde `reservation-extended` |
| `reservation-extended` | Comprador: el taller extendió el plazo de pago (ECOMM-127) | generado desde `seller-rejected` |
| `dispatch-documents` | Comprador: documentos del envío, con las guías de remisión y de envío y la factura adjuntas (ECOMM-141, ECOMM-146) | generado desde `order-shipped` |

Las cinco plantillas de talleres (ECOMM-99) usan los bloques de `seller-proof-review`: encabezado con logo, título,
texto, tabla de datos, botón, notas y pie. Conservan su diseño y su marcado; aún no están guardadas en RGE Studio. El
aviso al administrador va al correo de soporte técnico de Dashboard → Ayuda y soporte (ECOMM-100) y no se envía si ese
correo está vacío.

«Pendiente de reexportar»: el plan gratuito de RGE Studio permitió 6 exportaciones. Esos archivos se generaron con
los mismos bloques del diseño guardado y el mismo marcado que RGE produjo para 02–05 (comparado byte a byte); al
reexportarlos solo debería cambiar el orden de las reglas `@media`.

## Logos (ECOMM-97)

- **Dónde aparecen:** los 11 correos muestran en el encabezado el logo horizontal de la tienda, dentro de una caja blanca y con enlace a la tienda, y en el pie el isotipo sobre «¿Necesitas ayuda?».
- **Imágenes:** PNG a doble resolución que la tienda publica en `/brand/email/`. Los clientes de correo no muestran SVG.
  - Se generan desde `apps/storefront/public/brand/*.svg` con `node apps/server/scripts/email-logos.mjs`; vuelve a ejecutarlo si cambian los logos.
  - Las plantillas las cargan con los marcadores `https://calzarte.invalid/var/emailLogoUrl` y `.../emailIconUrl`, que `emailGlobals` convierte en la URL pública de la tienda (`STOREFRONT_URL`).
- **Texto alternativo:** con las imágenes bloqueadas, el encabezado muestra «CalzArte» en blanco.
- **Pendiente en RGE Studio:** los diseños guardados aún muestran «CalzArte» como texto. Al reexportar un correo, sustituye el título por un bloque de imagen con esos marcadores (200 × 76 en el encabezado y 42 × 48 en el pie) o vuelve a aplicar este cambio. La prueba `test/transactional-emails.test.cjs` lo exige.
