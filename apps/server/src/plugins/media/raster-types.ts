/**
 * Auditoría S2: solo imágenes raster. Un SVG o HTML subido como asset se serviría en el mismo origen que el dashboard
 * (cuyo token vive en `localStorage`) y podría ejecutar scripts. Sin dependencias: lo usan el servidor y la
 * compilación del dashboard (ECOMM-135).
 */
export const RASTER_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
export const RASTER_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
/** Para mostrar a quien sube imágenes. */
export const RASTER_FORMATS_LABEL = 'JPG, PNG, WebP, GIF o AVIF';
