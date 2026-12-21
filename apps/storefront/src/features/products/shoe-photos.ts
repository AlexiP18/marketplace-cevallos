import 'server-only';
import {cacheLife} from 'next/cache';
import sharp from 'sharp';
import {measureShoe, type ShoeBox} from './shoe-box';

export interface ShoePhotoData {
    src: string;
    /** Proporción del archivo; la foto se pide al tamaño que haga falta. */
    width: number;
    height: number;
    /** Contorno del calzado; `null` si la foto no es de estudio y hay que mostrarla completa. */
    box: ShoeBox | null;
}

const SAMPLE_SIZE = 320;
const TIMEOUT_MS = 4000;
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Dirección de una copia pequeña de la foto, solo para los servidores de fotos que la tienda ya admite
 * (`images.remotePatterns` en `next.config.ts`): los archivos de la API y las entregas de Cloudinary.
 */
export function sampleUrl(src: string, apiUrl = process.env.VENDURE_SHOP_API_URL): string | null {
    let url: URL;
    try {url = new URL(src);} catch {return null;}
    if (apiUrl && url.origin === new URL(apiUrl).origin && url.pathname.startsWith('/assets/')) {
        url.search = '';
        url.searchParams.set('w', String(SAMPLE_SIZE));
        url.searchParams.set('h', String(SAMPLE_SIZE));
        url.searchParams.set('mode', 'resize');
        return url.toString();
    }
    if (url.protocol === 'https:' && url.hostname === 'res.cloudinary.com' && /^\/[^/]+\/image\/upload\//.test(url.pathname)) {
        url.pathname = url.pathname.replace('/image/upload/', `/image/upload/c_limit,w_${SAMPLE_SIZE},h_${SAMPLE_SIZE}/`);
        return url.toString();
    }
    return null;
}

async function readShoePhoto(src: string): Promise<ShoePhotoData | null> {
    const sample = sampleUrl(src);
    if (!sample) return null;
    try {
        const response = await fetch(sample, {signal: AbortSignal.timeout(TIMEOUT_MS)});
        if (!response.ok) return null;
        const file = Buffer.from(await response.arrayBuffer());
        if (file.byteLength > MAX_BYTES) return null;
        const {data, info} = await sharp(file).flatten({background: '#fff'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject: true});
        return {src, width: info.width, height: info.height, box: measureShoe(data, info.width, info.height, info.channels)};
    } catch {
        return null;
    }
}

/**
 * Foto de un modelo con el contorno de su calzado (ECOMM-245), o `null` si la foto no existe o no responde. Una misma
 * dirección siempre es el mismo archivo, así que la medida se guarda; una falla, solo unos minutos.
 */
export async function getShoePhoto(src: string): Promise<ShoePhotoData | null> {
    'use cache';

    const photo = await readShoePhoto(src);
    if (photo) cacheLife('max'); else cacheLife('minutes');
    return photo;
}
