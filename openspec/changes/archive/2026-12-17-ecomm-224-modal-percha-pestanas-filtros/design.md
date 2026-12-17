## Context

El modal de la percha (ECOMM-209, 214, 216 y 217) junta el diagrama, la lectura de cajas y la tabla de productos del lugar. Las cajas leídas viven en la cola del navegador hasta «Guardar».

## Decisions

- **Filtros puros.** `shelf-product-filters.ts` arma las opciones y filtra sin React, para probarlo con `node --test`. Al cambiar de producto, `withProduct` vacía número, color, capellada y suela, y conserva nivel y estado.
- **Rangos del taller.** El número usa `buildVocabulary(workshopCatalogValues).ranges` e `isAllowedSize`, los mismos de «Ingreso del taller». Solo se ofrecen los rangos con alguna caja. Sin rangos, se elige talla por talla.
- **Un solo MultiSelect.** Se exporta el de la tabla de variantes, que ya muestra las muestras de color y tiene «Limpiar».
- **Recién guardado.** La cola guarda las claves «percha|SKU|posición» de lo guardado mientras el modal está abierto y un contador de guardados. El modal usa ese contador para abrir «Ya guardadas».
- **Carrera de consultas.** `cancelQueries` antes de las actualizaciones optimistas; después, el refresco de siempre.

## Risks / Trade-offs

- Una caja sin ficha de producto no aparece en el buscador. Se ve sin filtros.
