## Implementation
- [x] 1.1 Estrategia de Cloudinary, carpeta por taller y normalización de originales.
- [x] 1.2 Etiquetas PDF y catálogo público mediante el almacenamiento configurado; Cloudinary en el optimizador de la tienda.
- [x] 1.3 Script de migración, pruebas y prueba local con la cuenta real (`calzarte-dev`).
- [x] 1.4 Checks completos y MR.

## Evidence
- **Subida local** de una foto de 4160×3120 con GPS como taller Nike:
  - se guardó en `calzarte-dev/talleres/nike/source/…`, de 2000×1500 y sin EXIF;
  - la vista previa se entrega en WebP;
  - con `?preset=tiny` responde 200.
- **Migración local:** 58 archivos subidos sin errores; la segunda pasada omite los 58. La tienda muestra los productos existentes desde el CDN, en WebP de 5 a 35 KB.
- **Optimizador de la tienda:** acepta las URLs de Cloudinary (200).
- **Borrado desde todos los canales:** elimina el original y la vista previa de Cloudinary (404).
- **Checks:**
  - servidor: 248 pruebas, con 10 nuevas de `media-storage`;
  - tipos del servidor, del dashboard y de la tienda;
  - build, que genera `dist/migrate-assets-to-cloudinary.js`;
  - `deployment-checks`;
  - `spec:validate`.

## Pendiente
- Despliegue, migración en producción con `CLOUDINARY_FOLDER=calzarte` y evidencia en ECOMM-102, tras la confirmación del usuario.
