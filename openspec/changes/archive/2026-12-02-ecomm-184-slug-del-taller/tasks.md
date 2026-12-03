## Implementation
- [x] 1.1 Slug editable con «Regenerar» y validación en el servidor.
- [x] 1.2 Slugs anteriores, rol renombrado y migración.
- [x] 1.3 Redirección permanente en la tienda.
- [x] 1.4 «Guardar cambios» en la cabecera de «Mi almacén».
- [x] 1.5 Pruebas.

## Evidencia
- Servidor: 512 pruebas sin fallos (incluye `test/seller-slug-ecomm184.test.cjs` y `test/seller-public-profile.test.cjs`). `npm run build` sin errores.
- Navegador (copia aislada): al cambiar el nombre a «Taller Desarrollo Norte» y pulsar «Regenerar», el slug pasa a `taller-desarrollo-norte`; «Guardar cambios» de la cabecera guarda; la base guarda `previousSlugs = ["taller-desarrollo"]` y el rol `seller-admin-taller-desarrollo-norte`. Nombre, Slug y Regenerar miden 36 px y están en la misma línea.
- Shop API de esa copia: `sellerProfileBySlug("taller-desarrollo")` devuelve el taller con `slug: "taller-desarrollo-norte"`.
- Pendiente: la redirección de la página de la tienda no se abrió en el navegador (no se pudo levantar una segunda tienda Next apuntando a la copia); la cubren la consulta anterior y la prueba del código.
