import { Injectable } from '@nestjs/common';
import { ForbiddenError, ID, Permission, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { SellerProfile } from '../entities/seller-profile.entity';
import { WorkshopSizeChart } from '../entities/workshop-size-chart.entity';
import { REFERENCE_SIZE_CHART, SIZE_PATTERN, validateSizeChart, type WorkshopSize } from '../size-chart';

/** Tabla de tallas de cada taller (ECOMM-73): la edita el almacén del canal activo y la consulta la tienda. */
@Injectable()
export class WorkshopSizeChartService {
    constructor(private connection: TransactionalConnection) {}

    /** Perfil del canal activo, solo para quien administra ese almacén (UpdateSeller en el canal). */
    private async ownerProfile(ctx: RequestContext): Promise<SellerProfile> {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } }, relations: ['channel'] });
        if (!profile) throw new UserInputError('Selecciona el canal de tu almacén para configurar su tabla de tallas.');
        return profile;
    }

    private findRow(ctx: RequestContext, profileId: ID) {
        return this.connection.getRepository(ctx, WorkshopSizeChart).findOne({ where: { sellerProfile: { id: profileId } } });
    }

    /** Números de talla de los productos del taller (opciones `calzado-talla-*`), para cargarlos en la tabla. */
    private async productSizes(ctx: RequestContext, channelId: ID): Promise<string[]> {
        const rows: Array<{ name: string }> = await this.connection.getRepository(ctx, SellerProfile).query(
            `SELECT DISTINCT t.name
               FROM product_option o
               JOIN product_option_group g ON g.id = o."groupId" AND g.code LIKE 'calzado-talla%' AND g."deletedAt" IS NULL
               JOIN product_option_groups_product_option_group pg ON pg."productOptionGroupId" = g.id
               JOIN product p ON p.id = pg."productId" AND p."deletedAt" IS NULL
               JOIN product_channels_channel pc ON pc."productId" = p.id AND pc."channelId" = $1
               JOIN product_option_translation t ON t."baseId" = o.id
              WHERE o."deletedAt" IS NULL`,
            [channelId],
        );
        return [...new Set(rows.map(row => row.name.trim().replace(',', '.')).filter(size => SIZE_PATTERN.test(size)))].sort((a, b) => Number(a) - Number(b));
    }

    async current(ctx: RequestContext) {
        const profile = await this.ownerProfile(ctx);
        const row = await this.findRow(ctx, profile.id);
        // Sin tabla propia, el taller parte de la tabla de referencia y puede editarla (configured = false).
        return { sizes: row?.sizes ?? [...REFERENCE_SIZE_CHART], productSizes: await this.productSizes(ctx, profile.channel.id), configured: !!row };
    }

    async update(ctx: RequestContext, sizes: Array<{ size: string; lengthMm: number }>) {
        const profile = await this.ownerProfile(ctx);
        const checked = validateSizeChart(sizes);
        if ('error' in checked) throw new UserInputError(checked.error);
        const repo = this.connection.getRepository(ctx, WorkshopSizeChart);
        const row = await this.findRow(ctx, profile.id);
        await repo.save(repo.create({ ...(row ?? {}), sellerProfile: { id: profile.id }, sizes: checked.value }));
        return this.current(ctx);
    }

    /** Borra la tabla propia: el taller vuelve a la tabla de referencia. */
    async reset(ctx: RequestContext) {
        const profile = await this.ownerProfile(ctx);
        const row = await this.findRow(ctx, profile.id);
        if (row) await this.connection.getRepository(ctx, WorkshopSizeChart).remove(row);
        return this.current(ctx);
    }

    /**
     * Tablas de tallas de los talleres dueños de hasta 100 productos, para la tienda. Mismas reglas que el catálogo
     * público: el producto visible en el canal de la tienda y con un único taller dueño activo. Un taller sin tabla
     * propia recibe la tabla de referencia, marcada con `isReference`.
     */
    async forProducts(ctx: RequestContext, productIds: ID[]) {
        const ids = [...new Set(productIds.map(String))].filter(id => /^\d{1,10}$/.test(id)).slice(0, 100).map(Number);
        if (!ids.length) return [];
        const rows: Array<{ productId: number; name: string; sizes: string | null }> = await this.connection.getRepository(ctx, SellerProfile).query(
            `SELECT p.id AS "productId", sp."businessName" AS name, chart.sizes
               FROM product p
               JOIN product_channels_channel own ON own."productId" = p.id
               JOIN seller_profile sp ON sp."channelId" = own."channelId" AND sp.status = 'ACTIVE'
               LEFT JOIN workshop_size_chart chart ON chart."sellerProfileId" = sp.id
              WHERE p.id = ANY($1::int[]) AND p."deletedAt" IS NULL AND p.enabled
                AND EXISTS (SELECT 1 FROM product_channels_channel visible WHERE visible."productId" = p.id AND visible."channelId" = $2)
                AND (SELECT count(*) FROM product_channels_channel o JOIN seller_profile osp ON osp."channelId" = o."channelId" WHERE o."productId" = p.id) = 1`,
            [ids, ctx.channelId],
        );
        return rows.map(row => {
            let sizes: WorkshopSize[] | null = null;
            try { sizes = row.sizes ? JSON.parse(row.sizes) : null; } catch { sizes = null; }
            const own = Array.isArray(sizes) && sizes.length > 0;
            return { productId: String(row.productId), workshopName: row.name, sizes: own ? sizes! : [...REFERENCE_SIZE_CHART], isReference: !own };
        });
    }
}
