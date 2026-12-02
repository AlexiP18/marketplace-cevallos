## Why
ECOMM-182: https://linear.app/joel-penaloza/issue/ECOMM-182

La tesis declara incumplido RNF-MV-03 (confirmación ≤ 150 ms en operación normal y p95 ≤ 250 ms con 100 solicitudes) y pendiente la campaña k6 autenticada de RNF-MV-01. La línea base del 2 de diciembre (`f8912fb`) confirmó el incumplimiento: p95 de 604,8 ms con stock escaso y 282,8 ms con stock suficiente.

## What Changes
- **`ReservationService`:** el Worker de admisión publica las decisiones del lote en un solo mensaje Pub/Sub (`<REDIS_PREFIX>:marketplace-stock-decisions`) después del COMMIT; la API deja de leer el stream `marketplace-checkout:events` (unos cinco eventos por carrito). Si el mensaje se pierde, la espera vence en 1 s y `status` lee la decisión guardada en el trabajo o en PostgreSQL. Los Workers dedicados ya no abren `QueueEvents`.
- **`CheckoutStockService.admit`:** propietarios y canales se consultan una vez por variante, y las retenciones del lote se insertan en una sentencia.
- **`CatalogAttribute`:** el catálogo público comprueba el único propietario activo con una subconsulta por candidato; antes recorría todas las variantes publicadas.
- **`PublicCatalogService` y `WarehouseStockLocationStrategy`:** el saldo de las variantes de una página se lee en conjunto; antes eran dos consultas por variante, en serie.
- **`index-worker.ts`:** el Worker `general` corre con prioridad de CPU inferior a la normal.
- **Pruebas:** medición del catálogo con `inStock` y actualización de atributos; tiempos HTTP de catálogo y QR (`http-latency.campaign.ts`); campaña k6 autenticada y aislada (`test/k6/`, `k6-reservation.campaign.ts`), prueba unitaria del aviso por lote, fixture de envío del benchmark y lectura de QR con varias tomas en `marketplace.integration.ts`.

No cambian los umbrales, el orden FIFO, los bloqueos, la transacción ni el contrato GraphQL (`skip_specs: true`): la decisión se publica después del COMMIT y sigue en el trabajo y en PostgreSQL.
