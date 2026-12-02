## Why
ECOMM-177: https://linear.app/joel-penaloza/issue/ECOMM-177

Lote de pruebas de la tienda:

- El comprador no se enteraba del despacho mientras tenía abierto «Mis pedidos».
- Los bloques de tiempo de un taller seguían visibles después de confirmarse su pago.
- La promoción de envío gratis no decía qué cubría.
- El pago con PayPal no tenía un sonido de cobro.
- Al enviar el comprobante a veces aparecía «NEXT_REDIRECT».

## What Changes
- **Modal de despacho:** se abre cuando un taller despacha sus pares, en el detalle del pedido y en la lista de «Mis pedidos». Sale una vez por pedido de taller y navegador.
- **Bloques de tiempo:** el bloque de un taller pagado desaparece. La confirmación se avisa con un mensaje arriba a la derecha.
- **Resumen del pedido:** desglosa el envío en comunitario y aparte. La línea de la promoción de envío gratis indica cuánto cubre.
- **Sonido de cobro:** suena al confirmarse un pago con PayPal, sintetizado como los demás sonidos de la tienda.
- **Redirección:** los errores de redirección de Next.js se vuelven a lanzar (`unstable_rethrow`), en lugar de mostrarse como error.

## Impact
- Solo la tienda: no cambian contratos ni migraciones.
