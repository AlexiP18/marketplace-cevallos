## Categorías
- Vendure arma una colección con sus `CollectionFilter` y los de sus ancestros (`inheritFilters`). `footwear-category-filter` agrega la condición `productVariant.productId IN (SELECT p.id FROM product p WHERE …)` con tres listas opcionales:
  - géneros: `coalesce(nullif(btrim(genero), ''), 'Unisex')`;
  - tipos: `coalesce(…tipo…, 'Adulto')`;
  - estilos.
- Cada aplicación usa nombres de parámetro con `randomSuffix`, porque el filtro se repite en la categoría y en sus ancestros.
- Se eligieron los campos del producto, y no asignar facetas automáticamente, por dos razones:
  - son lo que el taller ya elige en la ficha;
  - las facetas son por canal y habría que mantenerlas sincronizadas en cada canal de vendedor.
- Vendure vuelve a aplicar los filtros de todas las colecciones ante cualquier `ProductEvent` o `ProductVariantEvent`. Por eso, cambiar el género de un producto lo mueve de categoría sin pasos manuales.
- **Migración:**
  - Reescribe `collection.filters` por slug, solo si la colección aún usa `facet-value-filter` y no usa ya el filtro nuevo.
  - No puede encolar trabajos, así que el contenido se recalcula al arrancar: `FootwearCategorySyncService`, solo en el proceso del servidor, llama a `CollectionService.triggerApplyFiltersJob` con las colecciones que usan el filtro.
  - Si nada cambió, el trabajo no modifica la pertenencia ni el índice.
  - El índice de búsqueda se actualiza con el `CollectionModificationEvent` del trabajo.
  - El archivo de la migración exporta solo la clase: TypeORM instancia todo lo que exporta.
- **Equivalencias de estilo:** «Hombre - Botas» acepta `Botas` y `Botas_Botines`, igual que «Mujer - Botas / Botines».
- El superadministrador no administra Colecciones en el dashboard (ECOMM-75). Con esta regla, las categorías no necesitan mantenimiento manual.

## Valores del bloque
- `filterValues(ctx, {collectionSlug, workshop})` parte de las variantes activas del canal (habilitadas y no eliminadas, con su producto).
  - Con categoría: solo las variantes que pertenecen a esa colección del canal.
  - Con taller: solo las de ese canal de vendedor activo.
  - Las listas de talla, capellada y suela salen de la proyección `footwear_catalog_attribute`.
- **Colores:**
  - Fuente: los colores registrados en la variante. Si la variante no tiene, los de la opción de color. Si tampoco hay, el nombre de la opción («Negro / Blanco»).
  - `value` es `footwear_normalize(nombre)`: el mismo valor que guarda la proyección, así que filtra igual que antes.
  - `name` es el nombre más usado. `hex` es el código hexadecimal más usado, o `null`.
- La búsqueda por texto usa los valores de toda la tienda.

## Storefront
- El bloque es el mismo en categoría, búsqueda y página del taller: solo las cuatro características.
  - Talla, Capellada y Suela siguen como listas.
  - Los materiales conocidos se traducen («sintetico» → «Sintético», «pvc» → «PVC»); los demás se muestran con mayúscula inicial.
- **Color:**
  - un grupo de botones con `aria-pressed`, más «Cualquiera»;
  - el círculo usa `swatchColors`/`swatchBackground` de ECOMM-74: el código del taller o, si no hay, la paleta por nombre;
  - si el color no se reconoce, se muestra solo el nombre;
  - volver a pulsar el color elegido lo quita.
- Si el valor elegido ya no está en la lista, sigue visible para poder quitarlo.
- «Limpiar filtros» también borra `horma`, `facets` y `page`, por enlaces antiguos.
- El catálogo mayorista (`?modo=b2b`) tiene sus propios filtros y no cambia.
