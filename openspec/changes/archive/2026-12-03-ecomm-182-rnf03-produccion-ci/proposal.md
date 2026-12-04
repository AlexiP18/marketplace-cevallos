## Why
ECOMM-182: https://linear.app/joel-penaloza/issue/ECOMM-182

RNF-03 (respuestas HTTP por debajo de 800 ms) solo se midió en local, en loopback y sin proxy ni TLS. El informe de cierre de la fase 2 lo registra como pendiente: no hay una medición contra producción con la red pública, TLS, nginx y la tienda Next.js.

## What Changes
- Script `deploy/production/http-latency-production.mjs`: lecturas anónimas de la portada del catálogo, un filtro de talla con `inStock`, una búsqueda por término y la página `/es`, con 1, 5 y 10 solicitudes simultáneas. Falla si alguna respuesta tarda 800 ms o más.
- Job manual `rnf03-production-latency` en GitLab CI, con el informe JSON como artefacto durante un año.
- Pruebas del script en `test:deployment` y sección en el runbook de producción.

## Impact
- Solo herramientas de medición y CI. Sin cambios de comportamiento, API ni datos: `skip_specs: true`.
- Cada ejecución pone unas 2400 solicitudes de solo lectura sobre la tienda pública durante cerca de 2 minutos; por eso el job es manual.
