import path from 'path';
import sharp from 'sharp';

/**
 * Auditoría S2: solo imágenes raster. Un SVG o HTML subido como asset se serviría en el mismo origen que el dashboard
 * (cuyo token vive en `localStorage`) y podría ejecutar scripts.
 */
export const RASTER_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
export const RASTER_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
const RASTER_FORMATS = ['jpeg', 'png', 'webp', 'gif', 'heif'];

/** Comprueba la extensión y el contenido real (sharp lee SVG como `svg`: se rechaza aunque diga `image/png`). */
export async function assertRasterImage(fileName: string, data: Buffer) {
    if (!RASTER_EXTENSIONS.includes(path.extname(fileName).toLowerCase())) throw new Error('Solo se aceptan imágenes JPG, PNG, WebP, GIF o AVIF.');
    let format: string | undefined;
    try { format = (await sharp(data).metadata()).format; } catch { format = undefined; }
    if (!format || !RASTER_FORMATS.includes(format)) throw new Error('El archivo no es una imagen JPG, PNG, WebP, GIF o AVIF válida.');
}
