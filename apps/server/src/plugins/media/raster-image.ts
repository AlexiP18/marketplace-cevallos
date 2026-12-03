import path from 'path';
import sharp from 'sharp';

import { RASTER_EXTENSIONS } from './raster-types';

export { RASTER_EXTENSIONS, RASTER_MIME_TYPES } from './raster-types';
const RASTER_FORMATS = ['jpeg', 'png', 'webp', 'gif', 'heif'];

/** Comprueba la extensión y el contenido real (sharp lee SVG como `svg`: se rechaza aunque diga `image/png`). */
export async function assertRasterImage(fileName: string, data: Buffer) {
    if (!RASTER_EXTENSIONS.includes(path.extname(fileName).toLowerCase())) throw new Error('Solo se aceptan imágenes JPG, PNG, WebP, GIF o AVIF.');
    let format: string | undefined;
    try { format = (await sharp(data).metadata()).format; } catch { format = undefined; }
    if (!format || !RASTER_FORMATS.includes(format)) throw new Error('El archivo no es una imagen JPG, PNG, WebP, GIF o AVIF válida.');
}
