## Why
La fase 3 de la validación de la tesis (ECOMM-188) cierra cuatro puntos técnicos abiertos con evidencia reproducible: RNF-03 por HTTPS público desde la red local, una suite E2E en navegador, una prueba de cancelación parcial fuera de Bodega y métricas descriptivas de entrega con SDD e IA.

La prueba de cancelación encontró un defecto. Al cancelar por la Admin API primero 1 par y después el resto de un pedido reservado en dos perchas (2 + 1), la segunda liberación sale otra vez de la primera percha. Esa percha queda con `stockAllocated = -1` y la segunda retiene 1 par que ya no pertenece a ningún pedido. El total del variante da 0, así que el error no aparece en la suma.

La revisión del kardex encontró un tercer defecto, anterior a este cambio: Vendure guarda las ventas (`SALE`) con cantidad negativa y la vista Kardex las sumaba como `-quantity`. Un ingreso de 4 pares seguido de una venta de 1 mostraba saldo 2 en el ingreso (real: 4).

## What Changes
- La estrategia de ubicaciones de Bodega calcula las liberaciones, ventas y cancelaciones con el saldo neto de cada percha para la línea (asignado menos liberado y vendido), no con las asignaciones originales.
- La vista Kardex y la liberación de reservas restan las ventas con `-abs(quantity)`.
- Prueba de integración aislada `partial-cancellation.integration.ts` que cancela por la Admin API un pedido sin pagar y otro pagado, y comprueba el invariante `stockOnHand >= stockAllocated >= 0` y el cuadre del kardex en cada percha.
- Suite E2E con Playwright en la tienda (`npm run test:e2e`) y job manual `storefront-e2e` en GitLab CI. El stack local habilita las fotos de la API en 127.0.0.1 (`STOREFRONT_ALLOW_LOCAL_IMAGES`) y sirve el dashboard compilado aunque haya un Vite de desarrollo en 5173 (`DASHBOARD_VITE_PORT`); los valores por omisión no cambian.
- `deploy/production/http-latency-production.mjs` acepta medir desde otro origen distinto del runner, cuenta errores HTTP sin cortar la medición cuando se pide y mide el tiempo base de red con `curl`.
- Script `tools/evidence/sdd-metrics.mjs` con métricas descriptivas del repositorio.

## Capabilities
### Modified Capabilities
- `warehouse-operations`: liberación por percha cuando un pedido se cancela fuera de Bodega.

## Impact
- `apps/server/src/plugins/warehouse/warehouse-stock-location-strategy.ts`
- `apps/server/src/vendure-config.ts`, `apps/storefront/next.config.ts`
- `apps/server/test/`, `apps/storefront/e2e/`, `.gitlab-ci.yml`, `deploy/production/`, `tools/evidence/`
