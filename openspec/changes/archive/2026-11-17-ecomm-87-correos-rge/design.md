## Diseño en RGE Studio
- **Cuenta:** organización «StartupJoel», espacio «Your workspace», carpeta «Root». Correos «CalzArte · 01» a «CalzArte · 10».
- **Diseño común:**
  - cabecera azul noche (#0F172A) con la marca de texto y «GAD Cevallos HUB · Calzado de talleres locales»;
  - tarjeta blanca de 600 px con borde superior terracota (#A04018);
  - botón terracota y pie con «Ayuda y soporte».
  - Sin imágenes externas: el correo se ve igual con las imágenes bloqueadas.
- **Marcadores**, porque RGE exige URL completas en los enlaces:
  - `{{variable}}` en los textos;
  - `https://calzarte.invalid/var/<variable>` en los enlaces (`.invalid` no resuelve nunca);
  - una fila de tabla que empieza con `[[each lista]]` se repite.
  - `prepareRgeTemplate` los convierte a Handlebars y falla si alguno queda sin convertir.
- **Límites del plan gratuito:**
  - 10 correos guardados: la bienvenida (11) quedó solo como borrador.
  - 6 exportaciones: 01–05 son la exportación literal.
  - 06–11 se generaron con los mismos bloques y el marcado que RGE produjo para 02–05. Ese marcado se comparó byte a byte con las exportaciones, salvo el orden de las reglas `@media`, que RGE varía.
  - Quedan pendientes de reexportar (`static/email/templates/README.md`).

## Generador
- `HandlebarsMjmlGenerator` pasaría el HTML por MJML y lo rompería. `RgeEmailGenerator`:
  - compila el cuerpo con escape HTML;
  - compila el remitente y el asunto como texto plano;
  - guarda en caché las plantillas compiladas.
- Las plantillas no usan ayudantes. Importes y fechas llegan ya formateados:
  - `es-EC`, por ejemplo «$143,00»;
  - fechas en hora de Ecuador y formato de 24 horas, porque «p. m.» terminaría en doble punto al final de una oración.

## Eventos
| Correo | Evento | Filtro |
|---|---|---|
| Confirma tu correo | `AccountRegistrationEvent` | token de verificación |
| Bienvenida | `AccountVerifiedEvent` | — |
| Restablece tu contraseña | `PasswordResetEvent` | token |
| Tu contraseña cambió | `HistoryEntryEvent` de cliente | `CUSTOMER_PASSWORD_UPDATED` o `CUSTOMER_PASSWORD_RESET_VERIFIED` |
| Confirma tu nuevo correo | `IdentifierChangeRequestEvent` | correo pendiente |
| Recibimos tu pedido | `MarketplaceOrderReservedEvent` | — |
| Recibo de pago / Venta confirmada | `OrderStateTransitionEvent` → `PaymentSettled` | pedido `Seller` con cliente, sin venir de `Modifying` |
| Va en camino | `OrderStateTransitionEvent` → `Shipped` | ídem |
| Pedido cancelado | `OrderStateTransitionEvent` → `Cancelled` | ídem; motivo del historial (`HistoryService`) |
| Comprobante por revisar | `PaymentProofSubmittedEvent` | — |

- **Cambio de contraseña:** Vendure no publica un evento al cambiarla desde «Mi cuenta», pero sí registra el historial del cliente; por eso se usa `HistoryEntryEvent` y no un interceptor.
- **Notificación de compra:** el evento se publica en los dos caminos de `reserveOrder` (preparación diferida y directa) y no en la llamada repetida que devuelve una reserva existente. Así cubre también el caso en que el carrito ya estaba en `ArrangingPayment`, que no produce transición.
- **Momento de entrega:** los eventos se publican con el contexto transaccional y EventBus los entrega al terminar la transacción.
- **Procesos:** EmailPlugin se suscribe en el servidor y en el worker, así que los correos salen también cuando la reserva, la expiración o la preparación ocurren en el worker.
- **Pedido completo pagado:** si se pagó el carrito completo, el subpedido tiene el pago contable `aggregate-payment-share`; el recibo muestra el pago real del pedido principal.
- **Códigos:** el cliente ve el código del pedido principal; el taller, el de su subpedido, que es el que muestra «Pagos y despacho».

## Configuración
- Las variables de entorno se leen en `vendure-config.ts`, como pide el proyecto.
- **En producción:**
  - sin `SMTP_HOST`, el comportamiento es el de antes: archivos, y nginx bloquea `/mailbox`;
  - con `SMTP_HOST`, falta de `EMAIL_FROM` detiene el arranque para no enviar desde un remitente no verificado.
- Las URL usan por defecto `PUBLIC_API_ORIGIN`, porque nginx sirve la tienda y la API en el mismo origen.
