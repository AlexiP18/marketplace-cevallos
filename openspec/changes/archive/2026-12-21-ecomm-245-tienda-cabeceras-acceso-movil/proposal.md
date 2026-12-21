## Why

El pedido del 2026-12-20 pide otro diseño para el encabezado de `/collection`, el de `/workshops` y la página `/sign-in`, porque parecen hechos con una plantilla genérica, y corregir los errores de uso de la versión móvil. Los tres comparten los mismos recursos: degradado azul, costura punteada, ícono en recuadro, antetítulo en mayúsculas, cajas de cifras y píldoras.

La auditoría móvil del 2026-12-20 (23 páginas públicas y 7 con sesión, a 390 y 320 px) encontró, entre otros:

- el encabezado de categoría mide unos 1000 px y los productos empiezan después de los 1400 px;
- «Talleres» se encima con «Español» en la barra de menús;
- lo que se escribe en «Ingresar» antes de que cargue la página se borra, y si se envía en ese momento la contraseña queda en la dirección de la página;
- campos y listas de 36 px, enlaces de 17 a 20 px y textos de 10 y 11 px;
- fotos que no cargan, con el ícono roto del navegador.

## What Changes

- Encabezado de categoría: una percha. El nombre de la categoría y un zapato real por subcategoría se apoyan en la misma línea; debajo, el nombre y la cantidad de cada una. Las cifras van en una oración. Las subcategorías muestran la misma percha con la actual marcada, título sin el prefijo («Botas», no «Hombre - Botas») y miga con su categoría.
- Encabezado del catálogo (`/search`): la misma percha, con un zapato por categoría.
- Encabezado de talleres: el plano real de calles del centro de Cevallos, con las calles que tienen talleres resaltadas.
- `/sign-in`, `/forgot-password` y `/reset-password`: la etiqueta de una caja de zapatos, con campos de 76 px. En escritorio, «Ingresar» va entre cajas con modelos reales del catálogo.
- Los formularios de acceso conservan lo escrito o autocompletado antes de cargar y nunca envían la contraseña en la dirección.
- Correcciones móviles: barra de menús, tamaños táctiles, textos de 12 px o más, pestañas de la cuenta, carrito, carrito lateral, panel de tallas, WhatsApp en las tarjetas, inicio, fotos que no cargan.
- Salen `PageHero` y la galería que se expande (`FluidExpandingGrid`), que solo usaban esos encabezados.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `storefront-shopping`: encabezados de categoría y de talleres, páginas de acceso, fotos que no cargan y uso con pantalla táctil.

## Impact

- Tienda: `features/collections`, `features/seller/workshops`, `features/search/routes`, `features/authentication/routes`, `site/navigation`, `components/ui` (tamaños táctiles) y textos en es, en y de.
- Dependencia directa nueva de la tienda: `sharp`, que Next ya instala y la raíz ya fija en la misma versión.
- Servidor: sin cambios. Sin migraciones ni variables de entorno.
- Datos de OpenStreetMap (ODbL) incluidos como trazos fijos, con su atribución visible.
