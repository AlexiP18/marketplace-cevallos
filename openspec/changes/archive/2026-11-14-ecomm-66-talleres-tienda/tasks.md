## Implementation
- [x] 1.1 `sellerProfileBySlug` solo con talleres activos y `Product.workshop` en la Shop API, con pruebas.
- [x] 1.2 Páginas `/workshops` y `/workshops/[slug]` con perfil, contacto seguro y productos filtrados.
- [x] 1.3 Taller en la ficha de producto; enlaces desde el inicio y el menú.
- [x] 1.4 Mensajes es/en/de, pruebas del storefront, tipos, lint, build y validación de OpenSpec.
- [x] 1.5 Verificación en el navegador (escritorio y móvil).
- [x] 1.6 Publicar MR y registrar evidencia en ECOMM-66.

## Evidence
- 1.1: `test/seller-public-profile.test.cjs` (3 pruebas):
  - el perfil por slug solo devuelve talleres activos y no carga la cuenta del administrador;
  - `Product.workshop` exige un único dueño activo;
  - los resolvers usan esas consultas.

  Shop API local: `sellerProfileBySlug("nike")` devuelve el perfil, un slug inexistente devuelve `null`, y `product.workshop` devuelve Nike y Taller Artesanal.
- 1.4:
  - servidor: 124 pruebas aprobadas, `tsc` y `npm run build -w server` sin errores;
  - storefront: 48 pruebas aprobadas (incluye `workshop-contact` y el filtro `workshop` de la búsqueda); `check-types`, `lint` y `npm run build -w storefront` pasan (91 páginas, con `/[locale]/workshops` y `/[locale]/workshops/[slug]`).

  El build del storefront solo pasa con la corrección de prerenderizado de ECOMM-59, que se aplica en su rama (!12) y llega aquí por merge.
- 1.5: navegador por CDP, a 1366 px y a 390 px:
  - listado con los 5 talleres, sin desplazamiento horizontal;
  - `/es/workshops/nike` muestra solo sus 5 productos, con filtros y orden, y enlaces `tel:+593…`, `wa.me/593…`, Facebook, Instagram, TikTok y sitio web;
  - la ficha de producto enlaza a `/es/workshops/nike`;
  - un slug inexistente muestra «Taller no encontrado»;
  - el inicio y el menú enlazan a las páginas nuevas;
  - sin errores en la página.
- No verificado: dispositivo físico. Producción sin desplegar.
- 1.6: MR !19 (https://gitlab.com/developer_joelpp/marketplace-cevallos/-/merge_requests/19) y evidencia registrada en Linear. Archivar no equivale a desplegar: la entrega se comprueba en el job de producción.
