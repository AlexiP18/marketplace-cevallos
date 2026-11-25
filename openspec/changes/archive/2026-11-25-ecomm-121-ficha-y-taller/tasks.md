## Implementation
- [x] 1.1 Galería de la ficha fijada bajo el alto visible del encabezado.
- [x] 1.2 «Mide tu pie» con cabecera y pie fijos.
- [x] 1.3 Tabla del modal con disponibilidad del modelo.
- [x] 1.4 Correo del taller: columna `showEmail`, campo `contactEmail` e interruptor en «Mi almacén».
- [x] 1.5 Teléfono y correo en texto en la página del taller.
- [x] 1.6 Pruebas, tipos, ESLint y compilación del servidor.
- [x] 1.7 Comprobación en el navegador.

## Evidence
- **Navegador (tienda local, 1232 px de ancho):**
  - Ficha de «Samba»: al bajar, la barra de menús se esconde (`--header-offset` pasa a 104 px) y la galería queda 20 px bajo el encabezado (antes, 160 px fijos).
  - «Mide tu pie»: con el contenido desplazado hasta el final, la cabecera (regla, título y ×) y el pie (consejo y «Cerrar») siguen visibles. La columna «En este modelo» marca 23, 28 y 34 como «Disponible» y el resto como «No se fabrica».
  - Página de Wonderland: muestra «097 546 5465» y «marlon@gmail.com» en texto, sobre los botones «Llamar» y «WhatsApp».
- **API local:** la migración `WorkshopStorefrontEmail1791778300000` corrió. `sellerProfileBySlug(slug: "wonderland") { contactEmail }` devuelve el correo del perfil.
- **Pruebas:**
  - tienda: 155 en verde, incluidas `tests/products/foot-measure-dialog.test.mjs` (3) y `tests/seller/workshop-contact-text.test.mjs` (1);
  - servidor: `test/workshop-contact-email.test.cjs` (3) en verde. Las dos fallas del conjunto completo dependen del entorno: falta `CORS_ORIGINS` en la copia de trabajo, y la prueba de Redis también falla en `main`.
- **Tipos y compilación:** `tsc` de la tienda sin errores, y `npm run build -w server` correcta.
