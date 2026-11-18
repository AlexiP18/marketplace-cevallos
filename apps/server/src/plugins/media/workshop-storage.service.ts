import { Inject, Injectable } from '@nestjs/common';
import { RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';

import { SellerProfile } from '../multivendor/entities/seller-profile.entity';
import { SellerMediaAccount } from './entities/seller-media-account.entity';
import { MEDIA_OPTIONS, MediaOptions } from './media.options';

/** Cupo de imágenes por taller en el almacenamiento del sistema (ECOMM-105). */
export const DEFAULT_WORKSHOP_QUOTA_BYTES = 5 * 1024 ** 3;
/** Desde este porcentaje se sugiere conectar Cloudinary. */
export const QUOTA_WARNING_RATIO = 0.8;

/** «5 GB», o en MB por debajo de 1 GB (cupos pequeños configurados con WORKSHOP_IMAGE_QUOTA_GB). */
export const formatGigabytes = (bytes: number) => bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toLocaleString('es-EC', { maximumFractionDigits: 2 })} GB`
    : `${(bytes / 1024 ** 2).toLocaleString('es-EC', { maximumFractionDigits: 1 })} MB`;

/**
 * Espacio de imágenes de cada taller en el sistema (disco del servidor), ECOMM-105.
 *
 * - **Uso:** suma de `asset.fileSize` (el original) de las imágenes asignadas al canal del taller que siguen en el
 *   sistema. Las trasladadas a su Cloudinary (`cuenta/…`) no cuentan. Las vistas previas (máximo 1600 px) no se suman.
 * - **Límite:** al alcanzar el cupo se rechazan las subidas nuevas del taller, salvo que tenga su Cloudinary conectado:
 *   entonces sus fotos de productos salen del sistema en segundo plano.
 */
@Injectable()
export class WorkshopStorageService {
    constructor(private connection: TransactionalConnection, @Inject(MEDIA_OPTIONS) private options: MediaOptions) {}

    get quotaBytes(): number {
        return this.options.workshopQuotaBytes ?? DEFAULT_WORKSHOP_QUOTA_BYTES;
    }

    /** Consulta de lectura sobre las tablas de imágenes y canales de Vendure (documentada en la guía de arquitectura). */
    async usedBytes(ctx: RequestContext, channelId: number): Promise<number> {
        const [row] = await this.connection.getRepository(ctx, SellerMediaAccount).manager.query(
            `SELECT COALESCE(SUM(a."fileSize"), 0)::bigint AS "used"
             FROM "asset" a JOIN "asset_channels_channel" ac ON ac."assetId" = a."id"
             WHERE ac."channelId" = $1 AND a."source" NOT LIKE 'cuenta/%'`,
            [channelId],
        );
        return Number(row?.used ?? 0);
    }

    /** Rechaza la subida si el canal activo es un taller sin Cloudinary que ya alcanzó su cupo. */
    async assertCanUpload(ctx: RequestContext): Promise<void> {
        const channelId = Number(ctx.channelId);
        const workshop = await this.connection.getRepository(ctx, SellerProfile).count({ where: { channel: { id: channelId } } });
        if (!workshop) return;
        if (await this.connection.getRepository(ctx, SellerMediaAccount).count({ where: { channelId } })) return;
        if ((await this.usedBytes(ctx, channelId)) < this.quotaBytes) return;
        throw new UserInputError(`Alcanzaste el límite de ${formatGigabytes(this.quotaBytes)} de imágenes en el sistema. Borra imágenes que ya no uses o conecta tu cuenta de Cloudinary en Multivendedor → Imágenes: las fotos de tus productos se guardarán ahí y liberarán tu espacio.`);
    }
}
