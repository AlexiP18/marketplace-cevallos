## Implementation
- [x] 1.1 Script de medición con lecturas anónimas y criterio de 800 ms.
- [x] 1.2 Job manual `rnf03-production-latency` con artefacto JSON.
- [x] 1.3 Pruebas con un servidor local falso en `test:deployment`.
- [x] 1.4 Sección en `deploy/production/README.md`.

## Evidencia
- [x] 2.1 `npm run test:deployment`: 20/20.
- [x] 2.2 Sondeo de 6 solicitudes contra producción el 2026-12-03: consulta y página responden; 142 variantes y 15 modelos públicos.
- [ ] 2.3 Ejecución del job contra producción, con confirmación del propietario.
