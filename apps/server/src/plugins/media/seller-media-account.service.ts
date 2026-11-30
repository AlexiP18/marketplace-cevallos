import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { DEFAULT_CHANNEL_CODE } from '@vendure/common/lib/shared-constants';
import {
    Asset, AssetEvent, AssetStorageStrategy, AssetType, ConfigService, EventBus, ForbiddenError, ID, JobQueue,
    JobQueueService, Logger, Permission, Product, ProductEvent, ProductVariantEvent, RequestContext,
    SerializedRequestContext, TransactionalConnection, UserInputError,
} from '@vendure/core';
import { LessThanOrEqual } from 'typeorm';

import { SellerProfile } from '../multivendor/entities/seller-profile.entity';
import { accountIdentifier, parseAccountIdentifier } from './asset-storage';
import { CloudinaryAssetStorageStrategy, CloudinaryCredentials, cloudinaryDeliveryUrl, verifyCloudinaryCredentials } from './cloudinary-asset-storage-strategy';
import { MediaPendingDeletion } from './entities/media-pending-deletion.entity';
import { SellerMediaAccountConnectedEvent } from './events/seller-media-account-connected.event';
import { WorkshopStorageService } from './workshop-storage.service';
import { SellerMediaAccount } from './entities/seller-media-account.entity';
import { MEDIA_OPTIONS, MediaOptions } from './media.options';

/** Días que se conserva la copia del sistema de una foto trasladada: la tienda guarda páginas en caché hasta una semana. */
export const MOVED_COPY_RETENTION_DAYS = 8;
const CLOUD_NAME = /^[a-z0-9_-]{1,100}$/i;
const API_KEY = /^[0-9]{6,30}$/;
const API_SECRET = /^[A-Za-z0-9_-]{10,100}$/;
const loggerCtx = 'Media';

/** Motivo comprensible para el taller; el mensaje técnico completo queda en el registro del Worker. */
export function friendlyCloudinaryError(message: string): string {
    if (/invalid signature|invalid api_key|unknown api key|api_secret|HTTP 401|disabled/i.test(message)) return 'Las credenciales ya no son válidas: revisa la API key y el API secret, o si la cuenta fue desactivada.';
    if (/rate limit|HTTP 420|HTTP 429/i.test(message)) return 'La cuenta alcanzó su límite de operaciones por hora. Se reintentará al editar el producto.';
    if (/quota|credits|storage limit|exceeded|usage limit/i.test(message)) return 'La cuenta superó la cuota de su plan de Cloudinary.';
    if (/file size too large/i.test(message)) return 'La foto supera el tamaño máximo que permite el plan de la cuenta.';
    if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT/i.test(message)) return 'No se pudo contactar con Cloudinary. Se reintentará al editar el producto.';
    return message.slice(0, 300);
}

/** La cuenta del taller solo recibe archivos nuevos: no se lee ni se comprueba nada en disco. */
const noLocalCopy: AssetStorageStrategy = {
    writeFileFromBuffer: async () => { throw new Error('Sin copia local'); },
    writeFileFromStream: async () => { throw new Error('Sin copia local'); },
    readFileToBuffer: async () => { throw new Error('Sin copia local'); },
    readFileToStream: async () => { throw new Error('Sin copia local'); },
    deleteFile: async () => {},
    fileExists: async () => false,
};

type MoveJob = { ctx: SerializedRequestContext; productId: ID };

/**
 * Cuenta de Cloudinary propia de cada taller (ECOMM-103).
 *
 * - **Conexión:** el administrador del taller registra cloud name, API key y API secret. Se verifican con Cloudinary
 *   y el secreto se cifra, como las credenciales de PayPal.
 * - **Traslado:** las fotos se suben primero al sistema; Vendure no sabe todavía si serán de un producto. Cuando se
 *   crea o actualiza un producto del taller, un trabajo mueve sus fotos a la cuenta del taller y cambia el
 *   identificador de la imagen. No se mueven el logo, los QR de cobro, el fondo de la tienda, las fotos del personal ni
 *   las imágenes compartidas con otro taller.
 * - **Si falla:** la foto se queda en el sistema y el error se guarda en la cuenta, para avisar al taller.
 * - **Copia del sistema:** se borra pasados {@link MOVED_COPY_RETENTION_DAYS} días (tarea programada).
 */
@Injectable()
export class SellerMediaAccountService implements OnModuleInit {
    private queue: JobQueue<MoveJob>;

    constructor(
        private connection: TransactionalConnection,
        private eventBus: EventBus,
        private jobQueues: JobQueueService,
        private config: ConfigService,
        private storage: WorkshopStorageService,
        @Inject(MEDIA_OPTIONS) private options: MediaOptions,
    ) {}

    async onModuleInit() {
        this.queue = await this.jobQueues.createQueue<MoveJob>({
            name: 'media-move-product-images',
            process: job => this.moveProductImages(RequestContext.deserialize(job.data.ctx), job.data.productId),
        });
        this.eventBus.ofType(ProductEvent).subscribe(event => {
            if (event.type !== 'deleted') void this.enqueue(event.ctx, [event.entity.id]);
        });
        this.eventBus.ofType(ProductVariantEvent).subscribe(event => {
            if (event.type !== 'deleted') void this.enqueue(event.ctx, event.entity.map(variant => variant.productId));
        });
        this.eventBus.ofType(AssetEvent).subscribe(event => {
            if (event.type === 'deleted') void this.deleteFromAccount(event.asset);
        });
        // ECOMM-105: al conectar la cuenta se trasladan las fotos de productos que ya tenía el taller, para liberar su cupo.
        this.eventBus.ofType(SellerMediaAccountConnectedEvent).subscribe(event => void this.enqueueChannelProducts(event.ctx, event.channelId));
    }

    // ---------- Configuración del taller (dashboard) ----------

    private async workshopChannel(ctx: RequestContext): Promise<number | null> {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } } });
        return profile ? Number(ctx.channelId) : null;
    }

    async status(ctx: RequestContext) {
        const channelId = await this.workshopChannel(ctx);
        const account = channelId ? await this.connection.getRepository(ctx, SellerMediaAccount).findOneBy({ channelId }) : null;
        return {
            available: Boolean(this.options.credentials),
            workshop: channelId !== null,
            connected: Boolean(account),
            cloudName: account?.cloudName ?? null,
            apiKey: account?.apiKey ?? null,
            verifiedAt: account?.verifiedAt ?? null,
            lastError: account?.lastError ?? null,
            lastErrorAt: account?.lastErrorAt ?? null,
            storageUsedBytes: channelId ? await this.storage.usedBytes(ctx, channelId) : 0,
            storageQuotaBytes: this.storage.quotaBytes,
        };
    }

    /** Verifica las credenciales con Cloudinary antes de guardarlas; el secreto se cifra. */
    async save(ctx: RequestContext, input: { cloudName: string; apiKey: string; apiSecret: string }) {
        const channelId = await this.workshopChannel(ctx);
        if (!channelId) throw new UserInputError('Selecciona el canal de un taller para conectar su cuenta de Cloudinary.');
        if (!this.options.credentials) throw new UserInputError('El servidor no tiene configurada la clave de cifrado de credenciales (PAYMENT_CREDENTIALS_KEY).');
        const credentials = { cloudName: input.cloudName.trim(), apiKey: input.apiKey.trim(), apiSecret: input.apiSecret.trim() };
        if (!CLOUD_NAME.test(credentials.cloudName)) throw new UserInputError('El cloud name solo tiene letras, números, «-» y «_».');
        if (!API_KEY.test(credentials.apiKey)) throw new UserInputError('La API key de Cloudinary es un número.');
        if (!API_SECRET.test(credentials.apiSecret)) throw new UserInputError('El API secret no tiene el formato de Cloudinary.');
        let valid = false;
        try { valid = await verifyCloudinaryCredentials(credentials, this.options.fetch); } catch { /* sin conexión: se informa abajo */ }
        if (!valid) throw new UserInputError('Cloudinary rechazó estas credenciales. Copia el cloud name, la API key y el API secret de la misma cuenta (Settings → API Keys).');
        const repo = this.connection.getRepository(ctx, SellerMediaAccount);
        const account = (await repo.findOneBy({ channelId })) ?? new SellerMediaAccount({ channelId });
        Object.assign(account, {
            cloudName: credentials.cloudName, apiKey: credentials.apiKey,
            secretCiphertext: this.options.credentials.encrypt(credentials.apiSecret),
            verifiedAt: new Date(), lastError: null, lastErrorAt: null,
        });
        await repo.save(account);
        await this.eventBus.publish(new SellerMediaAccountConnectedEvent(ctx, channelId));
        return this.status(ctx);
    }

    /** Vuelve al almacenamiento del sistema. Las fotos ya trasladadas se siguen viendo desde la cuenta del taller. */
    async remove(ctx: RequestContext) {
        const channelId = await this.workshopChannel(ctx);
        if (!channelId) throw new UserInputError('Selecciona el canal de un taller.');
        await this.connection.getRepository(ctx, SellerMediaAccount).delete({ channelId });
        return this.status(ctx);
    }

    // ---------- Traslado de fotos de productos ----------

    private async enqueue(ctx: RequestContext, productIds: ID[]) {
        try {
            // Sin cuentas de talleres no hay nada que trasladar: se evita un trabajo por cada cambio de producto.
            if (!(await this.connection.rawConnection.getRepository(SellerMediaAccount).count())) return;
            for (const productId of new Set(productIds.map(String))) await this.queue.add({ ctx: ctx.serialize(), productId });
        } catch (error) {
            Logger.error(`No se pudo programar el traslado de fotos: ${error instanceof Error ? error.message : error}`, loggerCtx);
        }
    }

    /** Programa el traslado de todos los productos vigentes del taller (al conectar su cuenta). */
    async enqueueChannelProducts(ctx: RequestContext, channelId: number) {
        try {
            const rows: Array<{ productId: number }> = await this.connection.rawConnection.query(
                `SELECT pc."productId" FROM "product_channels_channel" pc JOIN "product" p ON p."id" = pc."productId"
                 WHERE pc."channelId" = $1 AND p."deletedAt" IS NULL`,
                [channelId],
            );
            await this.enqueue(ctx, rows.map(row => row.productId));
        } catch (error) {
            Logger.error(`No se pudo programar el traslado de las fotos del taller ${channelId}: ${error instanceof Error ? error.message : error}`, loggerCtx);
        }
    }

    private async accountWithSecret(where: { channelId?: number; cloudName?: string }) {
        const query = this.connection.rawConnection.getRepository(SellerMediaAccount).createQueryBuilder('account').addSelect('account.secretCiphertext');
        if (where.channelId) query.where('account.channelId = :channelId', { channelId: where.channelId });
        else query.where('account.cloudName = :cloudName', { cloudName: where.cloudName });
        return query.getOne();
    }

    private credentialsOf(account: SellerMediaAccount): CloudinaryCredentials {
        if (!this.options.credentials) throw new Error('Falta PAYMENT_CREDENTIALS_KEY para descifrar la cuenta del taller.');
        return { cloudName: account.cloudName, apiKey: account.apiKey, apiSecret: this.options.credentials.decrypt(account.secretCiphertext) };
    }

    /**
     * Imagen que no es solo foto de producto: logo o QR de un taller, foto personal, fondo de tienda, o asignada a otro
     * taller. Consulta de lectura entre dominios (multivendor y canales de Vendure), documentada en la guía de
     * arquitectura.
     */
    private async isProtected(assetId: ID, channelId: number): Promise<boolean> {
        const id = String(assetId);
        const [row] = await this.connection.rawConnection.query(
            `SELECT (EXISTS (SELECT 1 FROM "seller_profile" WHERE "logoId" = $1)
                OR EXISTS (SELECT 1 FROM "seller_profile" WHERE "digitalWallets" ~ $2)
                OR EXISTS (SELECT 1 FROM "administrator_personal_profile" WHERE "photoId" = $1)
                OR EXISTS (SELECT 1 FROM "workshop_storefront" WHERE "backgroundImageId" = $1)
                OR EXISTS (SELECT 1 FROM "asset_channels_channel" ac JOIN "channel" c ON c."id" = ac."channelId"
                           WHERE ac."assetId" = $1 AND c."code" <> $3 AND c."id" <> $4)) AS "protected"`,
            [Number(id), `"qrAssetId":"?${Number(id)}"?[,}]`, DEFAULT_CHANNEL_CODE, channelId],
        );
        return Boolean(row?.protected);
    }

    async moveProductImages(ctx: RequestContext, productId: ID): Promise<{ moved: number; error?: string }> {
        const product = await this.connection.rawConnection.getRepository(Product).findOne({
            where: { id: productId },
            relations: { channels: true, featuredAsset: true, assets: { asset: true }, variants: { featuredAsset: true, assets: { asset: true } } },
        });
        if (!product || product.deletedAt) return { moved: 0 };
        const workshops = product.channels.filter(channel => channel.code !== DEFAULT_CHANNEL_CODE);
        if (workshops.length !== 1) return { moved: 0 };
        const channelId = Number(workshops[0].id);
        const account = await this.accountWithSecret({ channelId });
        if (!account) return { moved: 0 };

        const candidates = new Map<string, Asset>();
        for (const asset of [product.featuredAsset, ...product.assets.map(link => link.asset), ...product.variants.flatMap(variant => [variant.featuredAsset, ...variant.assets.map(link => link.asset)])]) {
            if (asset && asset.type === AssetType.IMAGE && !parseAccountIdentifier(asset.source)) candidates.set(String(asset.id), asset);
        }
        if (!candidates.size) return { moved: 0 };

        const storage = this.config.assetOptions.assetStorageStrategy;
        const target = new CloudinaryAssetStorageStrategy(this.credentialsOf(account), this.options.folder, noLocalCopy, this.options.fetch);
        let moved = 0;
        for (const asset of candidates.values()) {
            if (await this.isProtected(asset.id, channelId)) continue;
            const sourcePath = target.fullPath(asset.source);
            const previewPath = target.fullPath(asset.preview);
            // Los fallos del sistema (leer el archivo, la base de datos) hacen fallar el trabajo y quedan en el registro
            // del Worker: no son un problema de la cuenta del taller y no deben mostrársele como tal.
            const sourceData = await storage.readFileToBuffer(asset.source);
            const previewData = await storage.readFileToBuffer(asset.preview);
            try {
                // Con reintentos (otro trabajo del mismo producto o un fallo a medias), el archivo puede existir ya.
                await target.upload(sourcePath, sourceData, true);
                await target.upload(previewPath, previewData, true);
            } catch (error) {
                // Solo los fallos de la subida a Cloudinary se registran como problema de la cuenta del taller.
                const message = (error instanceof Error ? error.message : String(error)).slice(0, 480);
                Logger.warn(`Fotos del producto ${productId} sin trasladar a la cuenta de Cloudinary del taller ${channelId}: ${message}`, loggerCtx);
                const lastError = friendlyCloudinaryError(message);
                await this.connection.rawConnection.getRepository(SellerMediaAccount).update({ id: account.id }, { lastError, lastErrorAt: new Date() });
                return { moved, error: lastError };
            }
            const source = accountIdentifier(account.cloudName, sourcePath);
            const preview = accountIdentifier(account.cloudName, previewPath);
            // Solo si nadie la cambió entretanto; Vendure no tiene un servicio para cambiar la ubicación de un archivo.
            const result = await this.connection.rawConnection.createQueryBuilder().update(Asset)
                .set({ source, preview }).where('id = :id AND source = :old', { id: asset.id, old: asset.source }).execute();
            if (!result.affected) continue;
            const deleteAfter = new Date(Date.now() + MOVED_COPY_RETENTION_DAYS * 86_400_000);
            await this.connection.rawConnection.getRepository(MediaPendingDeletion).save([
                new MediaPendingDeletion({ identifier: asset.source, deleteAfter }),
                new MediaPendingDeletion({ identifier: asset.preview, deleteAfter }),
            ]);
            // Actualiza el índice de búsqueda (vistas previas del catálogo).
            await this.eventBus.publish(new AssetEvent(ctx, Object.assign(asset, { source, preview }), 'updated'));
            moved++;
        }
        if (account.lastError) await this.connection.rawConnection.getRepository(SellerMediaAccount).update({ id: account.id }, { lastError: null, lastErrorAt: null });
        return { moved };
    }

    /**
     * ECOMM-165: ¿sigue en la cuenta del taller la foto trasladada desde la copia `identifier`? Si no (404), devuelve la
     * imagen a las copias del sistema, cuando las dos (original y vista previa) siguen en disco, y avisa al taller.
     * `retry`: Cloudinary no respondió con claridad; se vuelve a intentar en la próxima ejecución.
     */
    private async checkMovedCopy(identifier: string, storage: AssetStorageStrategy): Promise<'present' | 'restored' | 'retry'> {
        const suffix = `/${this.options.folder}/${identifier}`;
        const [moved]: Array<{ id: number; source: string; preview: string } | undefined> = await this.connection.rawConnection.query(
            `SELECT id, source, preview FROM asset WHERE source LIKE 'cuenta/%' AND (right(source, $1) = $2 OR right(preview, $1) = $2) LIMIT 1`, [suffix.length, suffix]);
        const file = moved?.source ? parseAccountIdentifier(moved.source.endsWith(suffix) ? moved.source : moved.preview) : undefined;
        if (!moved || !file) return 'present';
        let response: Response;
        try {
            response = await (this.options.fetch ?? fetch)(cloudinaryDeliveryUrl(file.cloudName, file.fullPath, false), { method: 'HEAD' });
        } catch {
            return 'retry';
        }
        if (response.ok) return 'present';
        if (response.status !== 404) return 'retry';
        const local = (value: string) => {
            const parsed = parseAccountIdentifier(value);
            const prefix = `${this.options.folder}/`;
            return parsed?.fullPath.startsWith(prefix) ? parsed.fullPath.slice(prefix.length) : null;
        };
        const source = local(moved.source);
        const preview = local(moved.preview);
        if (!source || !preview || !(await storage.fileExists(source)) || !(await storage.fileExists(preview))) {
            Logger.warn(`La imagen ${moved.id} ya no está en la cuenta de Cloudinary «${file.cloudName}» y no hay copia del sistema para recuperarla.`, loggerCtx);
            return 'present';
        }
        const result = await this.connection.rawConnection.createQueryBuilder().update(Asset)
            .set({ source, preview }).where('id = :id AND source = :old', { id: moved.id, old: moved.source }).execute();
        if (!result.affected) return 'present';
        Logger.warn(`La imagen ${moved.id} faltaba en la cuenta de Cloudinary «${file.cloudName}»: vuelve a usar la copia del sistema.`, loggerCtx);
        await this.connection.rawConnection.getRepository(SellerMediaAccount).update({ cloudName: file.cloudName }, {
            lastError: 'Faltan fotos en tu cuenta de Cloudinary (¿las borraste allí?). Volvimos a mostrar las copias del sistema; se trasladarán de nuevo al editar el producto.',
            lastErrorAt: new Date(),
        });
        const asset = await this.connection.rawConnection.getRepository(Asset).findOne({ where: { id: moved.id } });
        if (asset) await this.eventBus.publish(new AssetEvent(RequestContext.empty(), asset, 'updated'));
        return 'restored';
    }

    /** Al borrar una imagen trasladada, se elimina también de la cuenta del taller, si sigue conectada. */
    async deleteFromAccount(asset: Asset) {
        const files = [asset.source, asset.preview].map(identifier => parseAccountIdentifier(identifier)).filter(file => !!file);
        if (!files.length) return;
        try {
            const account = await this.accountWithSecret({ cloudName: files[0]!.cloudName });
            if (!account) {
                Logger.warn(`La imagen ${asset.id} sigue en la cuenta de Cloudinary «${files[0]!.cloudName}», que ya no está conectada.`, loggerCtx);
                return;
            }
            const target = new CloudinaryAssetStorageStrategy(this.credentialsOf(account), this.options.folder, noLocalCopy, this.options.fetch);
            for (const file of files) await target.destroyPath(file!.fullPath);
        } catch (error) {
            Logger.warn(`No se pudo borrar la imagen ${asset.id} de la cuenta del taller: ${error instanceof Error ? error.message : error}`, loggerCtx);
        }
    }

    /**
     * Tarea programada: borra las copias del sistema cuyo plazo venció y que ya no usa ninguna imagen. ECOMM-165: antes
     * comprueba que la foto trasladada siga en la cuenta del taller; si la borraron allí, la imagen vuelve a la copia del
     * sistema (en lugar de quedar rota) y el taller ve el aviso en su cuenta de medios.
     */
    async deleteMovedCopies(limit = 200): Promise<number> {
        const repo = this.connection.rawConnection.getRepository(MediaPendingDeletion);
        const due = await repo.find({ where: { deleteAfter: LessThanOrEqual(new Date()) }, order: { deleteAfter: 'ASC' }, take: limit });
        const storage = this.config.assetOptions.assetStorageStrategy;
        let deleted = 0;
        for (const row of due) {
            const inUse = await this.connection.rawConnection.getRepository(Asset).exists({ where: [{ source: row.identifier }, { preview: row.identifier }] });
            try {
                const check = inUse ? 'present' : await this.checkMovedCopy(row.identifier, storage);
                // Sin respuesta clara de Cloudinary, la copia se conserva hasta la próxima ejecución.
                if (check === 'retry') continue;
                if (!inUse && check === 'present') { await storage.deleteFile(row.identifier); deleted++; }
                await repo.delete({ id: row.id });
            } catch (error) {
                Logger.warn(`No se pudo borrar la copia ${row.identifier}: ${error instanceof Error ? error.message : error}`, loggerCtx);
            }
        }
        return deleted;
    }
}
