## Implementation
- [x] 1.1 Script de medición con lecturas anónimas y criterio de 800 ms.
- [x] 1.2 Job manual `rnf03-production-latency` con artefacto JSON.
- [x] 1.3 Pruebas con un servidor local falso en `test:deployment`.
- [x] 1.4 Sección en `deploy/production/README.md`.
- [x] 1.5 Revisión del MR !92: informe parcial si la medición se corta, sin seguir redirecciones y sin más solicitudes después del primer error.

## Evidencia
- [x] 2.1 `npm run test:deployment`: 24/24. Las 4 pruebas de la revisión del MR (informe parcial, corte de workers, redirección y artefacto con error) fallan con la versión anterior del script.
- [x] 2.2 Sondeo de 6 solicitudes contra producción el 2026-12-03: consulta y página responden; 142 variantes y 15 modelos públicos.
- [x] 2.3 Job 18622956981 contra producción (revisión `87a7919`), con confirmación del propietario, 2026-12-04 de 03:27:52 a 03:28:47 UTC: 0/2250 (0,00 %) respuestas de 800 ms o más. Portada con 10 simultáneas p95 197,9 ms; página `/es` p95 309,8 ms. Después de la carga, los 4 servicios seguían activos con 0 reinicios.
