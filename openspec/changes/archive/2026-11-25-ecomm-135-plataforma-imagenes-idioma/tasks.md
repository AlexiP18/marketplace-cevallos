## Implementation
- [x] 1.1 Almacenamiento del sistema solo en disco; sin script ni opción de la cuenta general.
- [x] 1.2 Selector de imágenes sin SVG y con los formatos permitidos.
- [x] 1.3 Dashboard en español de Ecuador por defecto, con migración de preferencias.
- [x] 1.4 Pruebas y documentación.

## Evidence
- **Servidor:** `tsc --noEmit` sin errores. 344 pruebas en verde; las de configuración real se ejecutan con `APP_ENV=dev` y `JWT_SECRET`, como en el `.env` local.
- **Pruebas nuevas:** `test/dashboard-bundle-patches.test.cjs` aplica los cuatro ajustes al bundle instalado de Vendure 3.7.3. `test/media-storage.test.cjs` comprueba que, con `CLOUDINARY_URL` definida, el almacenamiento sigue en disco.
- **Pendiente:** ver el selector y el idioma en el navegador con el dashboard compilado.
