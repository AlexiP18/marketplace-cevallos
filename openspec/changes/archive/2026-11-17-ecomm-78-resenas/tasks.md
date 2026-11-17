## Implementation
- [x] 1.1 Plugin `reviews`: reglas, entidad, migración, servicio y Shop/Admin API.
- [x] 1.2 Página «Reseñas» del dashboard para el almacén y el superadministrador.
- [x] 1.3 Sección de opiniones y calificación promedio en la ficha de producto y en la página del taller.
- [x] 1.4 Pruebas, tipos, lint, builds y validación de OpenSpec.
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-78 (MR !31).

## Evidence
- 1.1: `test/reviews.test.cjs` (8 pruebas: reglas, elegibilidad, compra acreditada, una reseña por cliente, moderación conservada al editar, alcance del almacén y permisos de los resolvers). Contra la API local:
  - un visitante recibe `LOGIN_REQUIRED`;
  - Luis no compró el producto 88 y recibe `NOT_PURCHASED`;
  - una calificación de 6 estrellas o un comentario corto se rechazan;
  - editar conserva el id de la reseña;
  - el superadministrador no puede responder;
  - ocultar exige un motivo;
  - una reseña oculta sale del resumen.
- 1.2: navegador, dashboard en Vite (`:5173`), a 1280 y 390 px:
  - jorgito (Nike) ve 5 reseñas de su taller y responde la de Paola;
  - el superadministrador ve las 5 con «Ocultar» y sin «Responder».
- 1.3: `tests/reviews/reviews.test.mjs` (6 pruebas). Navegador en `/es/product/nike-zapatilla-running-air` y `/es/workshops/nike`, a 1280 y 390 px, sin errores de JavaScript ni desplazamiento horizontal:
  - un visitante ve «4,0 (1 opinión)», la lista y la invitación a iniciar sesión;
  - Luis ve «Solo quienes compraron este producto pueden calificarlo.»;
  - Paola envía sin estrellas, ve «Elige una calificación de 1 a 5 estrellas.» y luego publica 5 estrellas;
  - tras publicar aparecen el aviso «¡Gracias! Tu opinión se publicó.», «Tu opinión» con «Editar» y «Eliminar», y «4,5 (2 opiniones)»;
  - en el taller se ven «4,5 (2 opiniones)» en la cabecera y las dos opiniones sobre el taller.
- 1.4: servidor 173 pruebas, `test:architecture`, `test:dashboard`, `check-types` y `check-types:dashboard`; storefront 76 pruebas, `check-types` y `lint`; `test:deployment`; `npm run build -w server` y `npm run build -w storefront`; `npm run spec:validate`.
- No verificado:
  - dispositivo físico;
  - la migración en una copia de la base de producción.

  Producción sin desplegar.
- En desarrollo, el proxy del dashboard en `:3000` alternó entre Vite y la versión compilada con el equipo muy cargado. La verificación se hizo en `:5173`. Es el mismo comportamiento de desarrollo descrito en ECOMM-75.
