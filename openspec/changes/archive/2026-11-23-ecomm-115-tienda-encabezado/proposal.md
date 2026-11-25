## Why
ECOMM-115: https://linear.app/joel-penaloza/issue/ECOMM-115

El propietario revisó el inicio y el encabezado de la tienda:

- **Carrusel de talleres:** a veces no se puede elegir un taller. Las copias que completan la vuelta eran `inert`, y un elemento `inert` no recibe clics.
- **Barra de menús:** el resaltado al pasar el mouse tapaba el texto y no se sabía qué menú estaba activo. El enlace activo comparaba `/collection` con `/collection/hombre` y nunca coincidía.
- **Favoritos y carrito:** solo con sesión, con un aviso si no la hay, y con la foto del modelo.
- **Sonidos:** activados por defecto.
- **«Mis pedidos»:** visible solo con sesión.
- **«Agregar al carrito» sin sesión:** con una sesión vencida aparecía «No pudimos mostrar esta página». `getActiveCustomer` lanzaba el 401 en lugar de responder «sin sesión».
- **Contador del carrito:** la ficha no avisaba al encabezado, que se refrescaba cada 30 s.

## What Changes
- **Carrusel:** las copias llevan `aria-hidden` y `tabIndex={-1}` en lugar de `inert`. Se pueden pulsar, pero el teclado y los lectores de pantalla recorren cada taller una vez.
- **Barra de menús:**
  - Catálogo, colecciones, Talleres y Mis pedidos marcan la sección actual y sus subpáginas, con `aria-current`, color ámbar y una barra inferior;
  - el resaltado es un fondo translúcido que deja el texto legible.
- **Sesión en el cliente:** el encabezado publica si hay sesión (`SessionSync` → `useSignedIn`).
  - Sin sesión, el corazón, el panel de favoritos y el carrito muestran el aviso para iniciar sesión.
  - «Mis pedidos» se oculta en la barra y en el menú móvil.
- **Fotos:** los favoritos guardan la foto del modelo (URL https o del propio sitio), y el carrito lateral muestra la foto de cada producto.
- **Sonidos:** activados por defecto. Se apagan solo si el comprador los desactivó (`soundChosen`). El `sound: false` guardado antes por defecto no cuenta como decisión.
- **Sesión vencida:** `getActiveCustomer` trata el 401 o 403 como «sin sesión».
- **Contador:** al agregar desde la ficha se invalida la consulta `catalog-cart`.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `storefront-shopping`:
  - modificados: «Feedback accesible y voluntario» (sonidos activados por defecto), «Carrusel de talleres en el inicio» (copias que se pueden pulsar) y «Compra solo para clientes registrados» (sesión vencida);
  - añadidos: «Barra de menús con la sección activa» y «Favoritos, carrito y pedidos según la sesión».

## Impact
- **Tienda:**
  - `site/navigation` (barra, enlaces y menú móvil);
  - `features/authentication` (`session-store`, `session-sync` y avisos);
  - `features/shopping` (preferencias y favoritos);
  - `features/catalog/cart-drawer.tsx` y su consulta (fotos);
  - `features/account/customer.ts`;
  - `features/seller/workshops/workshop-carousel.tsx`.
- **Backend:** sin cambios. El servidor sigue exigiendo sesión para comprar (RNF-08); el estado de sesión en el navegador es solo para la interfaz.
- **Datos:** ninguno. Los favoritos siguen en el navegador.
