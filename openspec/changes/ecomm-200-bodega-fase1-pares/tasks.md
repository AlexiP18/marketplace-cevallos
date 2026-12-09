## 1. Datos
- [x] 1.1 Migración `1791780500000-warehouse-pairs` con ingresos, pares, historial con trigger, zona de recepción y código de percha.
- [x] 1.2 Entidades y registro en `WarehousePlugin`.

## 2. Servidor
- [x] 2.1 Recepción con percha opcional, clave de solicitud y pares con QR habilitados.
- [x] 2.2 Ubicar y trasladar un par escaneando su QR y la percha.
- [x] 2.3 Traslado y ajuste por cantidad limitados a pares sin QR.
- [x] 2.4 Serialización del stock anterior por percha.
- [x] 2.5 Alistamiento por par, idempotente y ordenado por percha.
- [x] 2.6 Liberación de escaneos al cancelar (`OrderProcess`) y despacho de pares (`FulfillmentProcess`).
- [x] 2.7 Reimpresión con el lote de un ingreso.

## 3. Dashboard
- [x] 3.1 «Recepción y perchas»: ingreso a recepción, aviso con impresión, «Ubicar pares escaneando», «Ingresos con QR», «Pares sin QR» e «Imprimir etiquetas de perchas».
- [x] 3.2 Etiquetas: modo de reimpresión desde un ingreso.
- [x] 3.3 Alistamiento: aviso de par ya validado.

## 4. Verificación
- [x] 4.1 Prueba de integración `warehouse-pairs.integration.ts` sobre una copia temporal de PostgreSQL.
- [x] 4.2 Pruebas de integración existentes de bodega: cancelación parcial, envío comunitario y stock en checkout.
- [x] 4.3 Pruebas unitarias del servidor.
