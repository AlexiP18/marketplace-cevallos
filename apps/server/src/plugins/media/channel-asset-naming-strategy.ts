import { HashedAssetNamingStrategy } from '@vendure/asset-server-plugin';
import { DEFAULT_CHANNEL_CODE } from '@vendure/common/lib/shared-constants';
import { RequestContext } from '@vendure/core';

/** Carpeta de las imágenes que sube el marketplace (canal por defecto) o una sesión sin canal. */
export const MARKETPLACE_ASSET_FOLDER = 'marketplace';

/**
 * Carpeta de un canal: `talleres/<código>` para cada taller y `marketplace` para el canal por defecto.
 * El prefijo `talleres/` evita que el código de un taller choque con las carpetas internas (`cache`, `source`…).
 */
export function channelAssetFolder(ctx?: RequestContext): string {
    const code = ctx?.channel?.code;
    if (!code || code === DEFAULT_CHANNEL_CODE) return MARKETPLACE_ASSET_FOLDER;
    const slug = code.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    return slug ? `talleres/${slug}` : MARKETPLACE_ASSET_FOLDER;
}

/**
 * Como {@link HashedAssetNamingStrategy}, pero con la carpeta del canal delante
 * (`talleres/nike/source/3f/foto.jpg`), para separar las imágenes de cada taller en el almacenamiento (ECOMM-102).
 * Las imágenes existentes conservan su ruta.
 */
export class ChannelAssetNamingStrategy extends HashedAssetNamingStrategy {
    generateSourceFileName(ctx: RequestContext, originalFileName: string, conflictFileName?: string): string {
        return `${channelAssetFolder(ctx)}/${super.generateSourceFileName(ctx, originalFileName, conflictFileName)}`;
    }

    generatePreviewFileName(ctx: RequestContext, sourceFileName: string, conflictFileName?: string): string {
        return `${channelAssetFolder(ctx)}/${super.generatePreviewFileName(ctx, sourceFileName, conflictFileName)}`;
    }
}
