## Why
ECOMM-135: https://linear.app/joel-penaloza/issue/ECOMM-135

- El marketplace no debe tener una cuenta de Cloudinary general: Cloudinary solo lo configura cada almacenista con su propia cuenta.
- El servidor ya rechazaba los SVG, pero el selector de imágenes del dashboard los mostraba y no decía qué formatos se aceptan.
- El dashboard arrancaba en inglés.

## What Changes
- **Almacenamiento (`media`):**
  - `mediaStorageFactory` guarda siempre en el disco del servidor. Si `CLOUDINARY_URL` sigue definida, solo avisa.
  - Se quitan el script `migrate-assets-to-cloudinary` y la opción `systemCloudName`. La cuenta propia de cada taller no cambia.
- **Dashboard (`shared/dashboard/bundle-patches.ts`, aplicado en `vite.config.mts`):**
  - El selector de imágenes abre la ventana de archivos con `accept` de formatos raster y descarta al arrastrar los demás.
  - El modal muestra «Formatos permitidos: JPG, PNG, WebP, GIF o AVIF. No se aceptan SVG…».
  - Las preferencias por defecto pasan a español de Ecuador.
  - La compilación falla si Vendure cambia el código que se ajusta.
- **Migración `1791778900000-dashboard-spanish-default`:** pasa a español a los usuarios que tenían el inglés en sus preferencias.
- `raster-types.ts` reúne los formatos permitidos, sin dependencias.

## Impact
- **Producción:** ya no definía `CLOUDINARY_URL`, así que no cambia nada.
- **Desarrollo local:** si la variable está en `apps/server/.env`, se ignora. Las imágenes subidas antes a esa cuenta general deben copiarse al disco.
- **Usuarios que eligieron el inglés a propósito:** la migración los pasa a español; pueden volver a cambiarlo en el menú de idioma.
