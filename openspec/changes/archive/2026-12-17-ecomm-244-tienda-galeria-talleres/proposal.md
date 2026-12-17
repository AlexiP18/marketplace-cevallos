## Why

El pedido del 2026-12-17 para la tienda pide encabezados de categoría y de talleres con una galería que amplía la foto elegida (estilo «Fluid Expanding Grid» de 21st.dev), tarjetas de talleres que se inclinan con el cursor (estilo «Tilt Effect»), tarjetas de locales más completas en la cinta del inicio y quitar de «Trabaja con nosotros» el antetítulo, el título, la descripción y la cinta gigante con ese texto.

## What Changes

- `FluidExpandingGrid` (`components/ui/fluid-expanding-grid.tsx`): hasta tres fotos en dos filas; la elegida ocupa su fila completa. Un botón por foto para ampliarla y un enlace a su producto o taller. Usa `motion`, ya instalado; 350 ms, sin movimiento con «reducir movimiento».
- Encabezado de categoría: la galería reemplaza al mosaico, con el precio desde de cada modelo. Encabezado de talleres: la galería reemplaza al mosaico de logos, con el logo centrado sobre el fondo de cada taller. El encabezado común pasa a esquinas de 2 rem.
- `TiltEffect` (`components/ui/tilt-effect.tsx`) en las tarjetas de `/workshops`: solo con el mouse.
- Cinta del inicio: cada taller es una tarjeta con su logo grande y centrado sobre el fondo de su página (y una copia difuminada del logo detrás), su lema o dirección, sus modelos publicados y su precio desde.
- «Trabaja con nosotros»: sin antetítulo, título, descripción ni la cinta «Trabaja con nosotros» a la vista; el título queda para lectores de pantalla. Se mantiene el mazo de pasos que sube al desplazar. `StepStack` acepta ir sin cinta.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `storefront-shopping`: encabezados de categoría y de talleres, tarjetas de talleres, cinta de talleres y «Trabaja con nosotros».

## Impact

- Tienda: componentes nuevos `fluid-expanding-grid.tsx`, `fluid-grid-layout.ts` y `tilt-effect.tsx`; `collection-hero.tsx`, `collections/data.ts` y `graphql.ts`; `workshops-hero.tsx`, `workshops/data.ts` y `routes/list-page.tsx`; `wordmark-ticker.tsx`, `workshop-ticker.tsx`, `join-us.tsx`, `page-hero.tsx`, `step-stack.tsx`, `globals.css` y textos en es, en y de.
- Servidor: sin cambios. Sin dependencias nuevas, migraciones ni variables de entorno.
