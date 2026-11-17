## Qué se mide
El taller registra el largo del pie, del talón al dedo más largo, que calza bien cada número con su horma. No registra el largo de la horma ni de la plantilla. Así el comprador compara directamente con lo que mide en casa, y la recomendación es el menor número cuyo largo alcanza el pie medido.

## Tabla de referencia
- `REFERENCE_SIZE_CHART` en `size-chart.ts`: del 20 al 45. Niños: 20 = 12,3; 21 = 13; 22 = 13,5; 23 = 14; 24 = 15; 25 = 15,5; 26 = 16; 27 = 16,5; 28 = 17,5; 29 = 18; 30 = 18,5; 31 = 19; 32 = 20; 33 = 20,5 cm. Adultos: 34 = 21,5; 35 = 22; 36 = 22,5; 37 = 23,5; 38 = 24; 39 = 24,5; 40 = 25,5; 41 = 26; 42 = 26,5; 43 = 27,5; 44 = 28; 45 = 28,5 cm. Crece en todos los números y pasa `validateSizeChart`.
- No se guarda una copia por taller: si no hay fila en `workshop_size_chart`, la tabla efectiva es la referencia. Así, una corrección futura de la referencia llega a todos los talleres que no la personalizaron. «Volver a la tabla de referencia» borra la fila.
- Guardar exige al menos un número, para distinguir «sin tabla propia» de una tabla vacía.
- La tienda la recibe con `isReference: true` y la rotula como medidas promedio: «≈» en cada número, nota de que el taller aún no publicó las medidas de su horma y «medida de referencia» en el catálogo. La guía original es de un fabricante; se usan solo las medidas, sin su marca.

## Datos
- `workshop_size_chart`: una fila por perfil (1:1, `ON DELETE CASCADE`) con `sizes` (JSON `[{size, lengthMm}]`), ordenados y validados por `validateSizeChart` en `size-chart.ts`. Ese módulo puro también lo usa el dashboard para avisar antes de enviar.
- Los números de los productos salen de las opciones `calzado-talla-*` de los productos del canal (tablas nativas `product_option*` y `product_option_groups_product_option_group`), en solo lectura.
- `productSizeCharts` aplica las mismas reglas que el catálogo público: el producto visible en el canal de la tienda y con un único taller dueño activo. Responde hasta 100 productos en una sola consulta, con la tabla propia o la de referencia (`isReference`).

## Tienda
- El fragmento tipado de las tarjetas viene del esquema de demo de Vendure. Por eso la tabla llega con `getProductSizeCharts` (caché `minutes`, etiquetas `seller-profiles` y `products`); si la API falla, se muestra el recordatorio sin medidas.
- `SizeGuidePanel` aparece en el grupo de talla (`calzado-talla-*`). Recomienda solo entre los números que tiene el producto. Si la API no responde, usa la estimación genérica del catálogo y lo indica como orientativa.
- El catálogo mayorista completa `lengthMm` con la tabla del taller o la de referencia (`lengthReference`). Si el número no está en ninguna, sigue «mm no publicados».

## Riesgos
- La medida depende de lo que declare cada taller; la recomendación es orientativa y se indica así.
- Los cambios se ven en la tienda en pocos minutos, por la caché.
