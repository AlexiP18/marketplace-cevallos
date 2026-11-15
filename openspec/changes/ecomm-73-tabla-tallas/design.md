## Qué se mide
El taller registra el largo del pie, del talón al dedo más largo, que calza bien cada número con su horma. No registra el largo de la horma ni de la plantilla. Así el comprador compara directamente con lo que mide en casa, y la recomendación es el menor número cuyo largo alcanza el pie medido.

## Datos
- `workshop_size_chart`: una fila por perfil (1:1, `ON DELETE CASCADE`) con `sizes` (JSON `[{size, lengthMm}]`), ordenados y validados por `validateSizeChart` en `size-chart.ts`. Ese módulo puro también lo usa el dashboard para avisar antes de enviar.
- Los números de los productos salen de las opciones `calzado-talla-*` de los productos del canal (tablas nativas `product_option*` y `product_option_groups_product_option_group`), en solo lectura.
- `productSizeCharts` aplica las mismas reglas que el catálogo público: el producto visible en el canal de la tienda y con un único taller dueño activo. Responde hasta 100 productos en una sola consulta.

## Tienda
- El fragmento tipado de las tarjetas viene del esquema de demo de Vendure. Por eso la tabla llega con `getProductSizeCharts` (caché `minutes`, etiquetas `seller-profiles` y `products`); si la API falla, se muestra el recordatorio sin medidas.
- `SizeGuidePanel` aparece en el grupo de talla (`calzado-talla-*`). Recomienda solo entre los números que tiene el producto. Sin tabla, usa la estimación genérica del catálogo y lo indica como orientativa.
- El catálogo mayorista completa `lengthMm` con la tabla del taller; si no hay tabla, sigue «mm no publicados».

## Riesgos
- La medida depende de lo que declare cada taller; la recomendación es orientativa y se indica así.
- Los cambios se ven en la tienda en pocos minutos, por la caché.
