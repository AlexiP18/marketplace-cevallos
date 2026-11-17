## Contexto
El pedido del comprador es un pedido agregado; al reservar, Vendure lo divide en un pedido hijo por taller. El pago manual ya se aprueba por pedido hijo desde Bodega (`reviewPayment` → `addManualPaymentToOrder` con `transferencia-validada`) y el guard impide `addManualPaymentToOrder` por API.

## PayPal por taller
- Cada taller (canal) tiene a lo sumo una `SellerPayPalAccount`: Client ID y entorno en claro, Secret cifrado (AES-256-GCM, `CredentialsCipher`) con `PAYMENT_CREDENTIALS_KEY` leída en `vendure-config.ts`. En desarrollo se usa una clave local fija; en producción, sin la clave, el PayPal por taller queda deshabilitado (no se puede configurar ni ofrecer) sin impedir el arranque.
- Admin (`UpdateSeller`, canal del taller): `currentSellerPayPal`, `setCurrentSellerPayPal` (verifica con OAuth de PayPal antes de guardar) y `removeCurrentSellerPayPal`. El Secret nunca vuelve a la API.
- Shop: `SellerPaymentInstruction.paypal` expone Client ID y entorno del taller; `createSellerPayPalOrder(channelCode)` crea el pedido de PayPal por `totalWithTax` del pedido hijo con `custom_id` = código del pedido hijo; `captureSellerPayPalOrder(channelCode, paypalOrderId)` exige la reserva vigente, bloquea el pedido hijo, captura (o consulta si ya estaba capturado), verifica estado, importe, moneda y `custom_id`, y registra el pago con `addManualPaymentToOrder` (método `paypal-taller`, transacción = id de captura). Es idempotente por `paypalOrderId`.
- Storefront: el SDK oficial se carga una vez por Client ID con `data-namespace`, para que convivan botones de varios talleres.
- El controlador PayPal de Vendure (pago sobre el pedido agregado) se conserva endurecido para los métodos ya configurados, pero la tienda deja de ofrecerlo.

## Billeteras digitales
- Lista fija en el backend (`DIGITAL_WALLETS`): DeUna y Peigo; se amplía en un solo lugar.
- `SellerProfile.digitalWallets`: JSON `[{ wallet, qrAssetId }]`, máximo una entrada por billetera. El QR es un `Asset` de imagen del canal del taller.
- Admin: `setSellerDigitalWallets(input)` para el administrador del taller (su canal) o el superadministrador; valida billetera de la lista y asset de imagen.
- Shop: `activeOrderPaymentInstructions` lista, por pedido hijo del pedido activo del comprador: taller, importe, moneda, QR (billetera y URL pública del asset), datos de transferencia de la cuenta principal y estado del comprobante. Solo para el propietario y con la reserva vigente.

## Comprobante por taller
- `submitActiveOrderPaymentProof(channelCode, reference, institution, amount, file)` valida el comprobante contra el `totalWithTax` del pedido hijo de ese taller y guarda solo su registro. El taller debe aceptar transferencia o tener al menos un QR.
- Aprobación y rechazo siguen en Bodega, por pedido hijo.

## PayPhone y datos existentes
- Migración: `payment_method.enabled = false` para el controlador `payphone-payment-handler`; las modalidades `payphone`/`deuna` se eliminan del JSON de `seller_profile`. Los pagos históricos conservan su método. Reversible volviendo a habilitar el método.
- Los dos pagos simulados de producción no se modifican automáticamente; queda a decisión del negocio.

## Compatibilidad y riesgos
- Contratos cambiados: `PaymentModalities(Input)`, `submitActiveOrderPaymentProof` (nuevo argumento `channelCode`). Consumidores: storefront (registro, checkout) y dashboard (perfil del vendedor). Se publican juntos.
- PayPal por taller requiere `PAYMENT_CREDENTIALS_KEY` en producción (32 bytes en base64 o hexadecimal) y que cada taller conecte su cuenta Business. Rotar la clave invalida los secretos guardados: los talleres deben volver a conectar PayPal. Un carrito con varios talleres implica un cobro de PayPal por taller.
- El QR estático no notifica pagos: la confirmación depende de la revisión del comprobante.

## Comprobaciones
Pruebas unitarias del controlador PayPal (importe, moneda, `custom_id`, simulación), de billeteras y de comprobante por taller; integración contra copia temporal de la base; build del servidor, `check-types` y `check-types:dashboard`; storefront `lint`, `npm test` y `tsc`.
