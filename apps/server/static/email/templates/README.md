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

«Pendiente de reexportar»: el plan gratuito de RGE Studio permitió 6 exportaciones. Esos archivos se generaron con
los mismos bloques del diseño guardado y el mismo marcado que RGE produjo para 02–05 (comparado byte a byte); al
reexportarlos solo debería cambiar el orden de las reglas `@media`.
