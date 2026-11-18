import path from 'path';
import sharp from 'sharp';

/** Lado mayor de los originales guardados (ECOMM-102). Las vistas previas se limitan aparte a 1600 px. */
export const SOURCE_MAX_SIZE = 2000;

const formats: Record<string, 'jpeg' | 'png' | 'webp'> = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp' };

/**
 * Prepara una imagen original antes de guardarla:
 * - la gira según su orientación EXIF;
 * - la reduce a {@link SOURCE_MAX_SIZE} px como máximo;
 * - quita sus metadatos (EXIF con GPS, XMP, IPTC) y conserva el perfil de color.
 *
 * Se mantiene el formato del archivo, porque su nombre y tipo ya están decididos. Si no hace falta ningún cambio, o el
 * archivo no es una imagen que se pueda procesar (GIF, SVG, animaciones, PDF…), se devuelve tal cual.
 */
export async function normalizeSourceImage(fileName: string, data: Buffer): Promise<Buffer> {
    const format = formats[path.extname(fileName).toLowerCase()];
    if (!format) return data;
    try {
        const meta = await sharp(data).metadata();
        if ((meta.pages ?? 1) > 1) return data;
        const oversized = Math.max(meta.width ?? 0, meta.height ?? 0) > SOURCE_MAX_SIZE;
        const rotated = (meta.orientation ?? 1) !== 1;
        if (!oversized && !rotated && !meta.exif && !meta.xmp && !meta.iptc) return data;
        const image = sharp(data)
            .rotate()
            .resize({ width: SOURCE_MAX_SIZE, height: SOURCE_MAX_SIZE, fit: 'inside', withoutEnlargement: true })
            .keepIccProfile();
        if (format === 'jpeg') return await image.jpeg({ quality: 85, mozjpeg: true }).toBuffer();
        if (format === 'png') return await image.png({ compressionLevel: 9 }).toBuffer();
        return await image.webp({ quality: 85 }).toBuffer();
    } catch {
        // Imagen dañada o formato que sharp no admite: Vendure decide después si puede generar su vista previa.
        return data;
    }
}
