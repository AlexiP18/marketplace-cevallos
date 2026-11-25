## Implementation
- [x] 1.1 Tipos permitidos solo raster.
- [x] 1.2 Comprobación de extensión y contenido al guardar originales.
- [x] 1.3 Cabeceras de seguridad en `/assets`.
- [x] 1.4 Pruebas, compilación y prueba en la API local.

## Evidence
- **API local** (superadministrador, `createAssets`):
  - un SVG con `image/svg+xml` devuelve `MimeTypeError` («The MIME type "image/svg+xml" is not permitted.»);
  - el mismo SVG como `evil.png` con `image/png` devuelve «El archivo no es una imagen JPG, PNG, WebP, GIF o AVIF válida.»;
  - un PNG real se crea (asset 80, borrado después).
- **`/assets`:**
  - `/assets/source/xx/logo.svg` responde con `nosniff`, la CSP `sandbox` y `Content-Disposition: attachment`;
  - `/assets/preview/xx/zapato__preview.jpg` responde con las mismas cabeceras, sin `attachment`.
- **Pruebas:** `test/asset-security.test.cjs` (2), `media-storage` y `modular-architecture`, en verde. `asset-preview` pasa con `APP_ENV=dev` y `JWT_SECRET`.
- **Compilación:** `npm run build -w server` correcta.
