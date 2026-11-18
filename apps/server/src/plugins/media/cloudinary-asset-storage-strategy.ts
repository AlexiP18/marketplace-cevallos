import { AssetStorageStrategy } from '@vendure/core';
import { createHash } from 'crypto';
import type { Request } from 'express';
import path from 'path';
import { Readable, Stream } from 'stream';
import { buffer as streamToBuffer } from 'stream/consumers';

export type CloudinaryCredentials = { cloudName: string; apiKey: string; apiSecret: string };
type ResourceType = 'image' | 'video' | 'raw';
type Fetch = typeof fetch;

/** Lee `CLOUDINARY_URL` (`cloudinary://<api_key>:<api_secret>@<cloud_name>`); sin valor, devuelve undefined. */
export function parseCloudinaryUrl(value?: string): CloudinaryCredentials | undefined {
    const raw = value?.trim();
    if (!raw) return undefined;
    const match = /^cloudinary:\/\/([^:@/]+):([^@/]+)@([a-z0-9_-]+)$/i.exec(raw);
    if (!match) throw new Error('CLOUDINARY_URL no tiene el formato cloudinary://<api_key>:<api_secret>@<cloud_name>.');
    return { apiKey: decodeURIComponent(match[1]), apiSecret: decodeURIComponent(match[2]), cloudName: match[3] };
}

const imageExtensions = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'tif', 'tiff', 'bmp', 'svg', 'ico', 'heic', 'heif']);
const videoExtensions = new Set(['mp4', 'webm', 'mov', 'ogv', 'mp3', 'wav', 'ogg', 'm4a', 'aac']);
/** Normaliza un identificador de Vendure y rechaza rutas con `..` o segmentos vacíos. */
export function cleanIdentifier(identifier: string): string {
    const clean = identifier.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean || clean.split('/').some(part => !part || part === '.' || part === '..')) throw new Error(`Identificador de archivo no válido: ${identifier}`);
    return clean;
}

/**
 * Tipo de recurso y public_id de una ruta completa de Cloudinary (`calzarte/talleres/nike/source/3f/foto.jpg`).
 * Las imágenes y vídeos se guardan sin extensión, como pide Cloudinary; los demás archivos (raw), con ella.
 */
export function locateCloudinaryPath(fullPath: string): { type: ResourceType; publicId: string; extension: string } {
    const clean = cleanIdentifier(fullPath);
    const extension = path.posix.extname(clean).slice(1).toLowerCase();
    const type: ResourceType = imageExtensions.has(extension) ? 'image' : videoExtensions.has(extension) ? 'video' : 'raw';
    return { type, publicId: type === 'raw' ? clean : clean.slice(0, clean.length - extension.length - 1), extension };
}

/** URL del CDN de una ruta completa; con `optimized`, las imágenes salen en el mejor formato y calidad para cada navegador. */
export function cloudinaryDeliveryUrl(cloudName: string, fullPath: string, optimized: boolean): string {
    const { type, publicId, extension } = locateCloudinaryPath(fullPath);
    const transformation = optimized && type === 'image' ? 'f_auto,q_auto/' : '';
    const file = type === 'raw' ? publicId : `${publicId}.${extension}`;
    return `https://res.cloudinary.com/${cloudName}/${type}/upload/${transformation}v1/${file.split('/').map(encodeURIComponent).join('/')}`;
}

/** Comprueba cloud name, API key y API secret con la API de administración (`/ping`). */
export async function verifyCloudinaryCredentials(credentials: CloudinaryCredentials, request: Fetch = fetch): Promise<boolean> {
    if (!/^[a-z0-9_-]{1,100}$/i.test(credentials.cloudName)) return false;
    const response = await request(`https://api.cloudinary.com/v1_1/${credentials.cloudName}/ping`, { headers: { authorization: basicAuth(credentials) } });
    return response.ok;
}

const basicAuth = (credentials: CloudinaryCredentials) => `Basic ${Buffer.from(`${credentials.apiKey}:${credentials.apiSecret}`).toString('base64')}`;

/** Caché de transformaciones del servidor de imágenes (URLs antiguas `/assets/...?preset=`): se queda en disco. */
const isLocalKey = (key: string) => /^cache\//.test(key);
const RECENT_MS = 120_000;
const RECENT_MAX = 20;

/**
 * Guarda los originales y las vistas previas de Vendure en Cloudinary (ECOMM-102).
 *
 * - **Identificadores:** se conservan las rutas de Vendure (`talleres/nike/source/3f/foto.jpg`). En Cloudinary van
 *   dentro de la carpeta configurada (`calzarte/…`), así que la base de datos no cambia al migrar.
 * - **Entrega:** las URLs públicas apuntan al CDN de Cloudinary, con formato y calidad automáticos.
 * - **Lectura:** si un archivo aún no se migró, se lee del disco local, para no romper durante la migración.
 * - **Caché:** la del servidor de imágenes (`cache/…`) sigue en disco.
 */
export class CloudinaryAssetStorageStrategy implements AssetStorageStrategy {
    private recent = new Map<string, { data: Buffer; at: number }>();

    constructor(
        private credentials: CloudinaryCredentials,
        private folder: string,
        private local: AssetStorageStrategy,
        private request: Fetch = fetch,
    ) {
        if (!/^[a-z0-9_-]+(\/[a-z0-9_-]+)*$/i.test(folder)) throw new Error('CLOUDINARY_FOLDER solo admite letras, números, «-», «_» y «/».');
    }

    async writeFileFromBuffer(fileName: string, data: Buffer): Promise<string> {
        if (isLocalKey(fileName)) return this.local.writeFileFromBuffer(fileName, data);
        await this.upload(this.fullPath(fileName), data, false);
        this.remember(fileName, data);
        return fileName;
    }

    /**
     * Sube una ruta completa con `overwrite=false`. Si ya existe, Cloudinary devuelve el recurso existente en lugar de
     * reemplazarlo: se rechaza (no se deben apuntar dos imágenes al mismo archivo) salvo con `allowExisting`, que usan
     * los reintentos de la migración y del traslado a la cuenta de un taller (ECOMM-103).
     */
    async upload(fullPath: string, data: Buffer, allowExisting: boolean): Promise<void> {
        const location = locateCloudinaryPath(fullPath);
        const result = await this.call('POST', `${location.type}/upload`, this.signed({ public_id: location.publicId, overwrite: 'false' }), data, path.posix.basename(fullPath));
        if (result.existing && !allowExisting) throw new Error(`Ya existe un archivo con el nombre ${fullPath} en Cloudinary.`);
    }

    /** Elimina una ruta completa (con su carpeta) de esta cuenta. */
    async destroyPath(fullPath: string): Promise<void> {
        const location = locateCloudinaryPath(fullPath);
        await this.call('POST', `${location.type}/destroy`, this.signed({ public_id: location.publicId, invalidate: 'true' }));
    }

    /** Ruta completa en Cloudinary de un identificador de Vendure: `<carpeta>/<identificador>`. */
    fullPath(identifier: string): string {
        return `${this.folder}/${cleanIdentifier(identifier)}`;
    }

    async writeFileFromStream(fileName: string, data: Stream): Promise<string> {
        return this.writeFileFromBuffer(fileName, await streamToBuffer(data as Readable));
    }

    async readFileToBuffer(identifier: string): Promise<Buffer> {
        if (isLocalKey(identifier)) return this.local.readFileToBuffer(identifier);
        const cached = this.recent.get(identifier);
        if (cached && Date.now() - cached.at < RECENT_MS) return cached.data;
        const response = await this.request(this.deliveryUrl(identifier, false));
        if (response.ok) return Buffer.from(await response.arrayBuffer());
        if (response.status === 404) return this.local.readFileToBuffer(identifier);
        throw new Error(`Cloudinary respondió ${response.status} al leer ${identifier}.`);
    }

    async readFileToStream(identifier: string): Promise<Stream> {
        return Readable.from(await this.readFileToBuffer(identifier));
    }

    async deleteFile(identifier: string): Promise<void> {
        if (isLocalKey(identifier)) return this.local.deleteFile(identifier);
        this.recent.delete(identifier);
        await this.destroyPath(this.fullPath(identifier));
        // Copia anterior a la migración, si la hay.
        if (await this.local.fileExists(identifier)) await this.local.deleteFile(identifier);
    }

    async fileExists(fileName: string): Promise<boolean> {
        if (isLocalKey(fileName)) return this.local.fileExists(fileName);
        if (this.recent.has(fileName)) return true;
        const location = this.locate(fileName);
        const encoded = location.publicId.split('/').map(encodeURIComponent).join('/');
        const response = await this.request(`${this.apiBase()}/resources/${location.type}/upload/${encoded}`, { headers: { authorization: basicAuth(this.credentials) } });
        if (response.ok) return true;
        if (response.status === 404) return this.local.fileExists(fileName);
        throw new Error(`Cloudinary respondió ${response.status} al comprobar ${fileName}.`);
    }

    toAbsoluteUrl(request: Request, identifier: string): string {
        if (!identifier || /^https?:\/\//.test(identifier)) return identifier;
        if (isLocalKey(identifier)) return this.local.toAbsoluteUrl?.(request, identifier) ?? identifier;
        return this.deliveryUrl(identifier, true);
    }

    /** URL del CDN de un identificador de Vendure (ver {@link cloudinaryDeliveryUrl}). */
    deliveryUrl(identifier: string, optimized: boolean): string {
        return cloudinaryDeliveryUrl(this.credentials.cloudName, this.fullPath(identifier), optimized);
    }

    /** Tipo de recurso y public_id en Cloudinary de un identificador de Vendure. */
    locate(identifier: string) {
        return locateCloudinaryPath(this.fullPath(identifier));
    }

    private remember(identifier: string, data: Buffer) {
        this.recent.set(identifier, { data, at: Date.now() });
        for (const [key, value] of this.recent) {
            if (this.recent.size <= RECENT_MAX && Date.now() - value.at < RECENT_MS) break;
            this.recent.delete(key);
        }
    }

    private apiBase() {
        return `https://api.cloudinary.com/v1_1/${this.credentials.cloudName}`;
    }

    /** Parámetros firmados de la API de subida: SHA-1 de los parámetros ordenados más el secreto. */
    private signed(params: Record<string, string>): Record<string, string> {
        const all = { ...params, timestamp: String(Math.floor(Date.now() / 1000)) };
        const toSign = Object.keys(all).sort().map(key => `${key}=${all[key as keyof typeof all]}`).join('&');
        const signature = createHash('sha1').update(toSign + this.credentials.apiSecret).digest('hex');
        return { ...all, api_key: this.credentials.apiKey, signature };
    }

    private async call(method: 'POST', endpoint: string, params: Record<string, string>, file?: Buffer, fileName?: string) {
        const form = new FormData();
        for (const [key, value] of Object.entries(params)) form.append(key, value);
        if (file) form.append('file', new Blob([new Uint8Array(file)]), fileName);
        const response = await this.request(`${this.apiBase()}/${endpoint}`, { method, body: form });
        const body: any = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(`Cloudinary: ${body?.error?.message || `HTTP ${response.status}`}`);
        if (endpoint.endsWith('/destroy') && !['ok', 'not found'].includes(body?.result)) throw new Error(`Cloudinary no eliminó el archivo (${body?.result}).`);
        return body;
    }
}
