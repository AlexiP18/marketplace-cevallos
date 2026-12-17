## Contexto
Una percha es una `StockLocation` de Vendure. La estrategia `WarehouseStockLocationStrategy` solo vende stock de perchas activas. El kardex (`stock_movement`) es inmutable por trigger desde ECOMM-118.

## Modelo de datos
- `warehouse_receipt`: un ingreso (`INGRESO`, suma stock) o una serialización (`SERIALIZACION`, no mueve stock). Tiene la clave de idempotencia (única por canal) y el lote de `label_code` con sus QR.
- `warehouse_pair`: un par con su `labelCodeId` (único), variante, canal, estado, ubicación actual y línea de pedido si está alistado.
- `warehouse_pair_event`: historial de cada par con su actor y el asiento del kardex que lo acompañó. Un trigger rechaza UPDATE y DELETE. Registra también la liberación de un QR sin par (stock anterior).
- `warehouse_reception_area`: una `StockLocation` de recepción por almacén. No es percha, así que la estrategia no la vende y «Stock anterior sin percha» la excluye.
- `warehouse_shelf.scanCode`: `SBS1:<uuid v4>`, opaco y fijo aunque cambie el código visible.

## Estados y transiciones
| Desde | Hacia | Operación | Stock de Vendure |
|---|---|---|---|
| — | EN_RECEPCION | Ingreso sin percha | +N en recepción (no vendible) |
| — | EN_PERCHA | Ingreso con percha o serialización | +N en la percha, o nada al serializar |
| EN_RECEPCION | EN_PERCHA | Ubicar escaneando | Dos asientos de suma cero: recepción → percha |
| EN_PERCHA | EN_PERCHA | Trasladar escaneando | Dos asientos de suma cero entre perchas |
| EN_PERCHA | ALISTADO | Escaneo de alistamiento | Ninguno: la reserva ya existe por cantidad |
| ALISTADO | EN_PERCHA | Cancelación del pedido | La cancelación de Vendure libera la reserva |
| ALISTADO | DESPACHADO | Despacho enviado | La venta del Fulfillment descuenta el stock |

Vendure reserva por cantidad y por ubicación al comprar. Por eso no existe un estado «reservado» por par: el par concreto se conoce al escanearlo.

## Sincronización con Vendure
Cada operación corre en la transacción del resolver (`@Transaction()`), en este orden:
1. Bloqueo de la clave de la solicitud (`pg_advisory_xact_lock(17917762, hashtext(canal:clave))`).
2. Bloqueos de stock en el orden actual: primero la variante y luego las ubicaciones, de menor a mayor.
3. Bloqueo de la fila del QR y de la fila del par (`FOR UPDATE`).
4. Movimiento con `StockMovementService.adjustProductVariantStock`.
5. Cambio de estado y evento, con el id del asiento.

La liberación al cancelar corre en `OrderProcess.onTransitionEnd`, y el paso a despachado en `FulfillmentProcess.onTransitionEnd`. Ambos ganchos corren dentro de la transacción de Vendure que cancela o despacha.

## Compatibilidad
- Los QR de PDF sueltos (sin par) siguen alistando con la percha elegida, como antes.
- El traslado y el ajuste por cantidad siguen funcionando para los pares sin QR.
- La serialización por percha da QR al stock anterior sin mover stock.
- Mientras convivan pares con y sin QR, un despacho de un par sin QR puede dejar en la percha más pares con QR que existencias. «Pares sin QR» lo muestra como «Sobran N QR».

## Riesgos
- La cancelación parcial de líneas (`cancelOrder` con líneas) no libera escaneos: solo la cancelación del pedido completo. Queda para la Fase 2.
- Un ingreso grande crea un `label_code`, un par y un evento por unidad en una transacción. La creación de códigos va en tandas de 2000.
