## Implementation
- [x] 1.1 Carrusel con copias que se pueden pulsar.
- [x] 1.2 Barra de menús con estado activo y resaltado legible.
- [x] 1.3 Sesión en el cliente: favoritos, carrito y «Mis pedidos» según la sesión.
- [x] 1.4 Fotos en favoritos y carrito lateral, sonidos activados y contador al instante.
- [x] 1.5 Sesión vencida tratada como «sin sesión».
- [x] 1.6 Pruebas, tipos, ESLint y comprobación en el navegador.

## Evidence
- **Navegador (tienda local con la API local):**
  - **Sin sesión, con una cookie de sesión inválida:** «Agregar al carrito» abría «No pudimos mostrar esta página»; ahora abre «Inicia sesión para comprar». El corazón y el carrito muestran sus avisos, «Mis pedidos» no aparece y el ícono de sonido está activado.
  - **Con sesión (cliente de prueba local `cliente.prueba115@calzarte.test`):**
    - aparece «Mis pedidos»;
    - el favorito guardado muestra la foto en «Mis favoritos»;
    - tras «Agregar al carrito», el contador pasó a 1 en unos 3 s, y el carrito lateral muestra la foto.
  - **Menú:** en `/es/collection/calzado-hombre`, «Hombre» tiene `aria-current="page"` en ámbar con barra inferior, y el resaltado de «Mujer» deja el texto legible.
  - **Carrusel:** el clic en una copia (`ul[data-copy]`) abre `/es/workshops/nike`.
- **Pruebas:** `tests/navigation/header-session.test.mjs` (4) y `tests/shopping/preferences.test.mjs` (4). `tests/seller/workshop-carousel.test.mjs` se actualizó.
- **Revisión de la MR:**
  - el estilo de los enlaces pasó a `header-nav-styles.ts`, sin `'use client'`: el enlace provisional del servidor ya sale con sus clases (comprobado en el HTML de `/es/workshops`);
  - `query()` lanza `VendureHttpError` con el código, y `isRejectedSession` solo trata 401 y 403 como «sin sesión» (prueba con 401, 403 y 500).
