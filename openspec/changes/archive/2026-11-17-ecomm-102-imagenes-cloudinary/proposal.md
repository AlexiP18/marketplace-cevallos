## Why
ECOMM-102: https://linear.app/joel-penaloza/issue/ECOMM-102

Las imágenes se guardaban en el disco del servidor de boxd, tal como se subían:
- fotos de celular de hasta 5 MB y 4160×3120;
- con sus metadatos EXIF, que pueden incluir la ubicación GPS;
- sin separación por taller.

El usuario creó una cuenta de Cloudinary para gestionarlas. Cloudinary aporta un CDN, formato y calidad automáticos según el navegador, y saca las imágenes del disco del servidor.

## What Changes
- **Almacenamiento:** con `CLOUDINARY_URL`, los originales y las vistas previas se guardan en Cloudinary, en la carpeta de `CLOUDINARY_FOLDER`. Sin esa variable se sigue usando el disco.
- **Carpeta por taller:** las imágenes nuevas van a `talleres/<código del canal>/…`, o a `marketplace/…` las del canal por defecto.
- **Originales:** antes de guardarse se giran según su EXIF, se reducen a 2000 px como máximo y pierden sus metadatos. Esto aplica con cualquier almacenamiento.
- **Entrega:** las URLs públicas salen del CDN de Cloudinary con `f_auto,q_auto`.
- **Lectores de imágenes:** las etiquetas PDF leen la imagen desde el almacenamiento configurado, y el catálogo público devuelve URLs absolutas.
- **Migración:** un script copia las imágenes existentes con las mismas rutas, así que la base de datos no cambia.
- **Tienda:** el optimizador de imágenes de Next acepta `res.cloudinary.com`.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `admin-platform`: almacenamiento de imágenes.

## Impact
- **Código:**
  - `plugins/media/*` y `vendure-config.ts`;
  - `labeling/services/label-pdf.service.ts`; `LabelingOptions` ya no recibe `assets`;
  - `footwear-catalog/services/public-catalog.service.ts`;
  - `apps/storefront/next.config.ts`.
- **Script:** `src/migrate-assets-to-cloudinary.ts` (`npm run assets:cloudinary`).
- **Operación:** `CLOUDINARY_URL` y `CLOUDINARY_FOLDER` en `server.env`. Hay que migrar justo después del despliegue.
- **Fuera de alcance:** el límite de espacio por taller y sus avisos van en otro ticket, pendiente de la decisión del usuario.
