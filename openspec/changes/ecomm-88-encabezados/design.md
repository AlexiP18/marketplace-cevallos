## Datos
- **Una consulta por categoría** (`CollectionHeroQuery`), con alias:
  - `collection` con sus hijas;
  - `sample`: búsqueda agrupada por producto, 3 resultados, con `totalItems` y el conteo por colección;
  - `cheapest`: la misma búsqueda ordenada por precio ascendente, 1 resultado.
  - Las tallas salen de `footwearFilterValues(collectionSlug)`, que ya usa el bloque de filtros (ECOMM-80); si falla, se omite la cifra.
- **Conteo de subcategorías:** la búsqueda devuelve el conteo de todas las colecciones de los resultados, incluidas las de otras categorías por el calzado unisex. `subcategories` se queda solo con las hijas y quita el prefijo «Hombre - ».
- **Caché:** `getCollectionHero` usa `'use cache'` con `cacheLife('hours')` y las etiquetas de la categoría (`collection-<slug>-<locale>-<moneda>` y `collection`), así que se invalida junto con la cuadrícula. `getPublishedModelCount` usa la etiqueta `collection`.

## Presentación
- **`PageHero` no tiene texto propio:** cada funcionalidad pasa los textos traducidos, lo que mantiene el trinquete de textos fijos.
- **Cifras:** `dl` con `dt` y `dd`; se ven primero el valor y luego la etiqueta (`flex-col-reverse`), sin alterar el orden de lectura.
- **Decoración:** la costura es un `::before`; los íconos llevan `aria-hidden`. El conteo de cada subcategoría se lee como «3 modelos» (`sr-only`).
- **Colores de acento:** Hombre #A04018, Mujer #B03A66, Niños #2563A8, Infantil #22735A. Todos admiten un ícono blanco encima. La banda conserva sus colores en modo oscuro, con un borde sutil para separarla del fondo.
- **Móvil:** la columna visual pasa debajo del texto. En Talleres se oculta el mosaico de logos, porque la lista de talleres aparece justo debajo.

## Dominio
- `collection-icon.tsx` pertenecía a la navegación, en `site`. Las funcionalidades no pueden importar de `site` (regla de ESLint), así que se mueve a `features/collections`, que es el dominio de las categorías.
- `collectionIcon` conserva su comportamiento para la navegación (ECOMM-81); `collectionTheme` añade el color y cubre las subcategorías.
