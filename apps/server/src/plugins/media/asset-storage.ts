import { AssetServerOptions, defaultAssetStorageStrategyFactory } from '@vendure/asset-server-plugin';
import { AssetStorageStrategy, Logger } from '@vendure/core';
import type { Request } from 'express';
import { Readable, Stream } from 'stream';
import { buffer as streamToBuffer } from 'stream/consumers';

import { cleanIdentifier, CloudinaryAssetStorageStrategy, cloudinaryDeliveryUrl, parseCloudinaryUrl } from './cloudinary-asset-storage-strategy';
import { normalizeSourceImage } from './image-normalization';
import { assertRasterImage } from './raster-image';

export type MediaStorageOptions = {
    /** `CLOUDINARY_URL`; sin valor, las imágenes se guardan en el disco del servidor. */
    cloudinaryUrl?: string;
    /** Carpeta raíz en Cloudinary (`calzarte` en producción, `calzarte-dev` en desarrollo). */
    cloudinaryFolder: string;
};

const isSourceKey = (key: string) => /(^|\/)source\//.test(key);

/**
 * Identificador de una imagen guardada en la cuenta de Cloudinary de un taller (ECOMM-103):
 * `cuenta/<cloud_name>/<ruta completa en esa cuenta>`. Lleva la cuenta en el propio identificador, así la imagen se
 * sigue viendo aunque el taller cambie de cuenta o la desconecte. El resto de identificadores son del sistema.
 */
export const ACCOUNT_PREFIX = 'cuenta/';

export function accountIdentifier(cloudName: string, fullPath: string): string {
    return `${ACCOUNT_PREFIX}${cloudName}/${cleanIdentifier(fullPath)}`;
}

export function parseAccountIdentifier(identifier: string): { cloudName: string; fullPath: string } | undefined {
    const match = /^cuenta\/([a-z0-9_-]{1,100})\/(.+)$/i.exec(identifier.replace(/^\/+/, ''));
    return match ? { cloudName: match[1], fullPath: cleanIdentifier(match[2]) } : undefined;
}

/**
 * Almacenamiento de imágenes de la plataforma, por encima del disco o de la cuenta de Cloudinary del sistema:
 * - normaliza los originales (`…/source/…`) antes de guardarlos (ECOMM-102): orientación, tamaño máximo y sin
 *   metadatos; las vistas previas y la caché se guardan tal cual;
 * - lee y entrega las imágenes trasladadas a la cuenta de un taller (`cuenta/…`, ECOMM-103) desde su CDN, sin
 *   credenciales. Su borrado lo hace `SellerMediaAccountService`, que tiene las credenciales del taller.
 */
export class MediaStorageStrategy implements AssetStorageStrategy {
    constructor(readonly inner: AssetStorageStrategy, private request: typeof fetch = fetch) {}

    async writeFileFromBuffer(fileName: string, data: Buffer): Promise<string> {
        if (parseAccountIdentifier(fileName)) throw new Error('Las imágenes de la cuenta de un taller solo las escribe el traslado.');
        if (!isSourceKey(fileName)) return this.inner.writeFileFromBuffer(fileName, data);
        await assertRasterImage(fileName, data);
        return this.inner.writeFileFromBuffer(fileName, await normalizeSourceImage(fileName, data));
    }

    async writeFileFromStream(fileName: string, data: Stream): Promise<string> {
        if (!isSourceKey(fileName)) return this.inner.writeFileFromStream(fileName, data);
        return this.writeFileFromBuffer(fileName, await streamToBuffer(data as Readable));
    }

    async readFileToBuffer(identifier: string): Promise<Buffer> {
        const account = parseAccountIdentifier(identifier);
        if (!account) return this.inner.readFileToBuffer(identifier);
        const response = await this.request(cloudinaryDeliveryUrl(account.cloudName, account.fullPath, false));
        if (!response.ok) throw new Error(`La cuenta de Cloudinary del taller respondió ${response.status} al leer ${identifier}.`);
        return Buffer.from(await response.arrayBuffer());
    }

    async readFileToStream(identifier: string): Promise<Stream> {
        return parseAccountIdentifier(identifier) ? Readable.from(await this.readFileToBuffer(identifier)) : this.inner.readFileToStream(identifier);
    }

    async deleteFile(identifier: string): Promise<void> {
        if (parseAccountIdentifier(identifier)) return;
        return this.inner.deleteFile(identifier);
    }

    async fileExists(fileName: string): Promise<boolean> {
        const account = parseAccountIdentifier(fileName);
        if (!account) return this.inner.fileExists(fileName);
        return (await this.request(cloudinaryDeliveryUrl(account.cloudName, account.fullPath, false), { method: 'HEAD' })).ok;
    }

    toAbsoluteUrl(request: Request, identifier: string) {
        const account = identifier ? parseAccountIdentifier(identifier) : undefined;
        if (account) return cloudinaryDeliveryUrl(account.cloudName, account.fullPath, true);
        return this.inner.toAbsoluteUrl?.(request, identifier) ?? identifier;
    }
}

/** `storageStrategyFactory` de AssetServerPlugin: Cloudinary si hay `CLOUDINARY_URL`, si no el disco local. */
export function mediaStorageFactory(options: MediaStorageOptions) {
    return async (pluginOptions: AssetServerOptions): Promise<AssetStorageStrategy> => {
        const local = await defaultAssetStorageStrategyFactory(pluginOptions);
        const credentials = parseCloudinaryUrl(options.cloudinaryUrl);
        if (!credentials) return new MediaStorageStrategy(local);
        Logger.info(`Imágenes en Cloudinary (${credentials.cloudName}), carpeta «${options.cloudinaryFolder}».`, 'Media');
        return new MediaStorageStrategy(new CloudinaryAssetStorageStrategy(credentials, options.cloudinaryFolder, local));
    };
}
