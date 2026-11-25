## Why
ECOMM-131: https://linear.app/joel-penaloza/issue/ECOMM-131

Un comprador reservó, envió el comprobante y espera a que el taller lo valide. Si intenta agregar otro zapato, la tienda muestra el error de Vendure «Order contents may only be modified when in the "AddingItems" state». El pedido reservado sigue como carrito activo en `ArrangingPayment` hasta que el taller aprueba, y Vendure no deja modificar un pedido en ese estado.

## What Changes
- **Carrito liberado.** Cuando cada parte vigente del pedido está pagada o tiene su comprobante enviado o aprobado, el pedido deja de ser el carrito (`active = false`). Vendure abre un carrito nuevo con el siguiente producto. Lo decide el resolver de checkout después de cada comprobante o pago de PayPal: `WarehouseService.allPartsSubmitted` y `ReservationService.releaseCart`.
- **Pago desde «Mis pedidos».** `activeOrderPaymentInstructions`, `submitActiveOrderPaymentProof`, `createSellerPayPalOrder` y `captureSellerPayPalOrder` aceptan `orderCode` opcional. `ReservationService.customerCheckoutOrderId` lo resuelve solo para un pedido agregado del cliente con sesión, en el mismo canal. La página del pedido muestra el panel de pago mientras esté en `ArrangingPayment`, para reenviar un comprobante rechazado.
- **Aviso al terminar.** Si ya no queda nada por pagar, el paso «Pago» lleva al pedido en «Mis pedidos», con el aviso «Recibimos tu pago» y «Seguir comprando». La redirección la hace la acción del servidor: al refrescar, el checkout sin carrito llevaría al carrito vacío.
- **Error explicado.** Si el carrito todavía espera el pago, agregar, cambiar o quitar productos explica en el idioma de la tienda que hay que terminar el pago en «Finalizar compra» (`features/cart/cart-error.ts`).

## Impact
- **API:** argumentos opcionales nuevos. Sin migraciones.
- **Reservas:** no cambia el vencimiento. Un comprobante pendiente no detiene el plazo; el taller puede extenderlo (ECOMM-127).
