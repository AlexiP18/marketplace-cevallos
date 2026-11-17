## Why
ECOMM-88: https://linear.app/joel-penaloza/issue/ECOMM-88

Se pidió que el encabezado de las páginas Hombre, Mujer, Niños, Infantil y Talleres fuera más elaborado. Las categorías solo mostraban su nombre y Talleres un título con una línea de texto.

## What Changes
- **Encabezado común (`PageHero`)**: banda azul noche con una costura punteada, el acento de la sección, cifras en una lista de definiciones y una columna visual. Es el único `h1` de la página.
- **Categorías** (Hombre, Mujer, Niños, Infantil y sus subcategorías):
  - ícono y color propios de cada categoría; las subcategorías usan los de la suya;
  - texto de presentación en es/en/de para las cuatro categorías; las subcategorías usan su descripción del catálogo;
  - cifras del catálogo: modelos, rango de tallas con existencias y precio desde;
  - accesos a las subcategorías que tienen modelos, con su cantidad;
  - fotos de hasta tres modelos que enlazan a su ficha;
  - sin modelos, el encabezado lo explica y lleva al catálogo completo, sin cifras vacías.
- **Talleres**:
  - cantidad de talleres activos y de modelos publicados;
  - cómo se compra: directo al taller, al detal o por mayor en curvas, y formas de pago según el taller;
  - mosaico de logos (o iniciales) que lleva a cada taller, solo desde pantallas medianas;
  - invitación a «Vende con nosotros».

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`: encabezado de categorías y del listado de talleres.

## Impact
- **Tienda:**
  - `src/components/page-hero.tsx` y estilos `.page-hero*` en `globals.css`;
  - `features/collections/`: `collection-hero.tsx`, `collection-facts.ts` (funciones puras), `CollectionHeroQuery` y `getCollectionHero` (caché de horas, mismas etiquetas que la categoría);
  - `collection-icon.tsx` pasa de `site/navigation` a `features/collections`, porque las funcionalidades no pueden importar de `site`; la navegación lo importa desde ahí;
  - `features/seller/workshops/`: `workshops-hero.tsx` y `getPublishedModelCount`;
  - mensajes `Collection.hero` y `Workshops.hero` en es/en/de;
  - prueba `tests/collections/collection-hero.test.mjs`.
- **Servidor:** sin cambios; se usan la búsqueda, las colecciones y `footwearFilterValues` existentes.
