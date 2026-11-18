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
        const location = this.locate(fileName);
        const result = await this.call('POST', `${location.type}/upload`, this.signed({ public_id: location.publicId, overwrite: 'false' }), data, path.basename(fileName));
        // Con overwrite=false, Cloudinary devuelve el recurso existente en lugar de reemplazarlo: no se debe apuntar
        // dos imágenes de Vendure al mismo archivo.
        if (result.existing) throw new Error(`Ya existe un archivo con el nombre ${fileName} en Cloudinary.`);
        this.remember(fileName, data);
        return fileName;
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
        const location = this.locate(identifier);
        this.recent.delete(identifier);
        await this.call('POST', `${location.type}/destroy`, this.signed({ public_id: location.publicId, invalidate: 'true' }));
        // Copia anterior a la migración, si la hay.
        if (await this.local.fileExists(identifier)) await this.local.deleteFile(identifier);
    }

    async fileExists(fileName: string): Promise<boolean> {
        if (isLocalKey(fileName)) return this.local.fileExists(fileName);
        if (this.recent.has(fileName)) return true;
        const location = this.locate(fileName);
        const encoded = location.publicId.split('/').map(encodeURIComponent).join('/');
        const response = await this.request(`${this.apiBase()}/resources/${location.type}/upload/${encoded}`, { headers: { authorization: this.basicAuth() } });
        if (response.ok) return true;
        if (response.status === 404) return this.local.fileExists(fileName);
        throw new Error(`Cloudinary respondió ${response.status} al comprobar ${fileName}.`);
    }

    toAbsoluteUrl(request: Request, identifier: string): string {
        if (!identifier || /^https?:\/\//.test(identifier)) return identifier;
        if (isLocalKey(identifier)) return this.local.toAbsoluteUrl?.(request, identifier) ?? identifier;
        return this.deliveryUrl(identifier, true);
    }

    /** URL del CDN: con `optimized`, las imágenes salen en el mejor formato y calidad para cada navegador. */
    deliveryUrl(identifier: string, optimized: boolean): string {
        const { type, publicId, extension } = this.locate(identifier);
        const transformation = optimized && type === 'image' ? 'f_auto,q_auto/' : '';
        const file = type === 'raw' ? publicId : `${publicId}.${extension}`;
        const encoded = file.split('/').map(encodeURIComponent).join('/');
        return `https://res.cloudinary.com/${this.credentials.cloudName}/${type}/upload/${transformation}v1/${encoded}`;
    }

    /** Tipo de recurso y public_id en Cloudinary; las imágenes y vídeos se guardan sin extensión, como pide Cloudinary. */
    locate(identifier: string): { type: ResourceType; publicId: string; extension: string } {
        const clean = identifier.replace(/\\/g, '/').replace(/^\/+/, '');
        if (!clean || clean.split('/').some(part => !part || part === '.' || part === '..')) throw new Error(`Identificador de archivo no válido: ${identifier}`);
        const extension = path.posix.extname(clean).slice(1).toLowerCase();
        const type: ResourceType = imageExtensions.has(extension) ? 'image' : videoExtensions.has(extension) ? 'video' : 'raw';
        const withoutExtension = type === 'raw' ? clean : clean.slice(0, clean.length - extension.length - 1);
        return { type, publicId: `${this.folder}/${withoutExtension}`, extension };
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

    private basicAuth() {
        return `Basic ${Buffer.from(`${this.credentials.apiKey}:${this.credentials.apiSecret}`).toString('base64')}`;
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
