import { AssetServerOptions, defaultAssetStorageStrategyFactory } from '@vendure/asset-server-plugin';
import { AssetStorageStrategy, Logger } from '@vendure/core';
import type { Request } from 'express';
import { Readable, Stream } from 'stream';
import { buffer as streamToBuffer } from 'stream/consumers';

import { CloudinaryAssetStorageStrategy, parseCloudinaryUrl } from './cloudinary-asset-storage-strategy';
import { normalizeSourceImage } from './image-normalization';

export type MediaStorageOptions = {
    /** `CLOUDINARY_URL`; sin valor, las imágenes se guardan en el disco del servidor. */
    cloudinaryUrl?: string;
    /** Carpeta raíz en Cloudinary (`calzarte` en producción, `calzarte-dev` en desarrollo). */
    cloudinaryFolder: string;
};

const isSourceKey = (key: string) => /(^|\/)source\//.test(key);

/**
 * Normaliza los originales (`…/source/…`) antes de guardarlos, con cualquier almacenamiento (ECOMM-102):
 * orientación, tamaño máximo y sin metadatos. Las vistas previas y la caché se guardan tal cual.
 */
export class NormalizedSourceStorageStrategy implements AssetStorageStrategy {
    constructor(readonly inner: AssetStorageStrategy) {}

    async writeFileFromBuffer(fileName: string, data: Buffer): Promise<string> {
        return this.inner.writeFileFromBuffer(fileName, isSourceKey(fileName) ? await normalizeSourceImage(fileName, data) : data);
    }

    async writeFileFromStream(fileName: string, data: Stream): Promise<string> {
        if (!isSourceKey(fileName)) return this.inner.writeFileFromStream(fileName, data);
        return this.writeFileFromBuffer(fileName, await streamToBuffer(data as Readable));
    }

    readFileToBuffer(identifier: string) { return this.inner.readFileToBuffer(identifier); }
    readFileToStream(identifier: string) { return this.inner.readFileToStream(identifier); }
    deleteFile(identifier: string) { return this.inner.deleteFile(identifier); }
    fileExists(fileName: string) { return this.inner.fileExists(fileName); }
    toAbsoluteUrl(request: Request, identifier: string) { return this.inner.toAbsoluteUrl?.(request, identifier) ?? identifier; }
}

/** `storageStrategyFactory` de AssetServerPlugin: Cloudinary si hay `CLOUDINARY_URL`, si no el disco local. */
export function mediaStorageFactory(options: MediaStorageOptions) {
    return async (pluginOptions: AssetServerOptions): Promise<AssetStorageStrategy> => {
        const local = await defaultAssetStorageStrategyFactory(pluginOptions);
        const credentials = parseCloudinaryUrl(options.cloudinaryUrl);
        if (!credentials) return new NormalizedSourceStorageStrategy(local);
        Logger.info(`Imágenes en Cloudinary (${credentials.cloudName}), carpeta «${options.cloudinaryFolder}».`, 'Media');
        return new NormalizedSourceStorageStrategy(new CloudinaryAssetStorageStrategy(credentials, options.cloudinaryFolder, local));
    };
}
