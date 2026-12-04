## Implementación
- [x] 1.1 Prueba aislada de cancelación parcial y completa por la Admin API, sin pagar y pagada (`partial-cancellation.integration.ts`).
- [x] 1.2 Liberación, venta y cancelación con el saldo neto de cada percha; asientos con la cantidad de su percha; kardex y reservas que restan las ventas guardadas en negativo.
- [x] 1.3 Suite E2E con Playwright (`npm run test:e2e`) y job manual `storefront-e2e`.
- [x] 1.4 RNF-03 desde la red local, con errores contados, tiempo del servidor y base de red con curl.
- [x] 1.5 Script de métricas SDD + IA (`tools/evidence/sdd-metrics.mjs`).

## Evidencia
Paquete en `evidencias_cierre_calzarte_fase3/` (fuera del repositorio). Commit probado: `49183df`.
- [x] 2.1 Cancelación: en `5955be5` falla (percha con `stockAllocated = -1`); en `49183df`, 4/4 pasos liberan exactamente lo pedido y el kardex cuadra. Regresión `checkout-stock` y `marketplace`: código 0.
- [x] 2.2 E2E contra el build de producción local: 4/4. El primer intento (0/4) falló por el entorno local; corregido en `49183df` sin cambiar las aserciones.
- [x] 2.3 RNF-03 contra `https://marketplace-cevallos.com` desde Ecuador, 2026-12-04 de 15:47:04 a 15:49:17 UTC: 0/2250 (0,00 %) respuestas de 800 ms o más y 0/2250 (0,00 %) errores HTTP. Mediana TCP de 74 ms y TLS de 80 ms.
- [x] 2.4 Métricas y suites: servidor 526/526, tienda 249/249, despliegue 28/28, `spec:validate` 26/26 y 145/145.
- [x] 2.5 Revisión de producción durante RNF-03: `87a7919`, último despliegue exitoso según GitLab (job 18621252156); no se leyó `deployed-revision` en la máquina.
- [ ] 2.6 Job manual `storefront-e2e` en GitLab: sin ejecutar.
