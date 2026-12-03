## Why
ECOMM-182: https://linear.app/joel-penaloza/issue/ECOMM-182

La tesis tiene pendientes de rendimiento: RNF-03 por HTTP no cumple en la búsqueda por término ni en la portada a 10 solicitudes simultáneas, y RNF-MV-01 solo se midió con 100 VUs aunque el requisito habla de 100 a 1000 usuarios.

## What Changes
- **Búsqueda por término (RNF-03):** la consulta del catálogo une `product` también por `si.productId`. Sin esa igualdad PostgreSQL cruzaba cada producto con todas las filas del índice y evaluaba el texto del término en ese producto cruzado (2465 evaluaciones en lugar de 145 con los datos de desarrollo; de 269 ms a 47 ms la consulta).
- **Total de variantes del catálogo:** sale de la búsqueda agrupada de la página (`count(*)` por modelo y su suma). Antes se repetía la búsqueda sin agrupar solo para contar. El resultado es el mismo (comprobado con 10 filtros).
- **Variantes de la portada (RNF-03):** `PublicCatalogService.list` lee las variantes solo con los campos que usa (inventario y colores) y sin relaciones eager. Antes traía también precios y traducciones de cada variante. La salida es idéntica en 6 consultas comparadas; el caudal de la portada con 10 simultáneas pasó de 16,3 a 20,9 solicitudes/s en el perfil local.
- **Campaña k6 a escala (RNF-MV-01):** `k6-reservation.campaign.ts` acepta `K6_VUS_LIST`, `K6_SCRIPT` y `K6_SQL_FILE`. El guion `02_race_condition_escalado_autenticado.js` reutiliza el de 100 VUs y juzga solo la integridad; la latencia se registra sin umbral.

## Impact
- Sin cambios de comportamiento ni de API: mismas respuestas del catálogo y mismos umbrales (150, 250, 85 y 800 ms; 0 % de sobreventa).
- `skip_specs: true`: rendimiento y herramientas de prueba.
