## Why
ECOMM-182: https://linear.app/joel-penaloza/issue/ECOMM-182

RNF-03 pide menos de 800 ms por solicitud HTTP. En `c6eff75`, la portada del catálogo con 10 solicitudes simultáneas dio p95 823,8 ms (15/150 de 800 ms o más). Medido paso a paso sobre una copia de la base, la parte que no depende del stock costaba unos 125 ms por solicitud: búsqueda de modelos ≈39 ms, variantes ≈47 ms y filtros ≈38 ms. El stock vendible costaba ≈35 ms.

## What Changes
- `PublicCatalogService` guarda 10 s, con `CacheService` de Vendure, la página sin stock: modelos, variantes, totales, talleres y filtros.
- En cada solicitud se leen el stock vendible, los umbrales de venta, las perchas con saldo y el estado del taller dueño.
- Una consulta con `inStock` (verdadero o falso) no usa la caché.
- Los eventos de producto, variante, asignación a canal, precio, opción, grupo de opciones, colección, foto, canal y estado del taller invalidan la caché en el proceso. Un contador de generación impide servir una página calculada antes del cambio.
- Las solicitudes simultáneas de la misma página comparten una lectura.
- El contrato GraphQL no cambia.

## Impact
- Capacidad `footwear-catalog`: requisito nuevo «Página del catálogo público en caché breve».
- Código: `public-catalog.service.ts` y `public-catalog-models.test.cjs`.
- El índice de búsqueda, que el Worker actualiza aparte, se refleja en la portada a más tardar 10 s después.
- La evidencia de rendimiento queda en el informe de cierre de la fase 2, fuera del repositorio.
