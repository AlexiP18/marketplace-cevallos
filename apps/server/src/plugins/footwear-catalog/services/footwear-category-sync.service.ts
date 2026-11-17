import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ChannelService, Collection, CollectionService, Logger, ProcessContext, RequestContext, TransactionalConnection } from '@vendure/core';
import { footwearCategoryFilter } from '../footwear-category.filter';

/**
 * Al arrancar el servidor, vuelve a calcular las categorías que usan `footwear-category-filter` (ECOMM-80). Vendure
 * solo recalcula una colección cuando se edita ella o un producto; esto cubre la migración que cambió sus filtros y
 * cualquier cambio futuro en la regla. Si nada cambió, el trabajo no modifica nada.
 */
@Injectable()
export class FootwearCategorySyncService implements OnApplicationBootstrap {
    constructor(private process: ProcessContext, private connection: TransactionalConnection, private channels: ChannelService, private collections: CollectionService) {}

    async onApplicationBootstrap() {
        if (!this.process.isServer) return;
        try {
            const ids = await this.categoryCollectionIds();
            if (!ids.length) return;
            const channel = await this.channels.getDefaultChannel();
            const ctx = new RequestContext({ apiType: 'admin', channel, languageCode: channel.defaultLanguageCode, isAuthorized: true, authorizedAsOwnerOnly: false });
            await this.collections.triggerApplyFiltersJob(ctx, { collectionIds: ids });
        } catch (error) {
            Logger.warn(`No se pudieron recalcular las categorías de calzado: ${error instanceof Error ? error.message : String(error)}`, 'FootwearCategorySync');
        }
    }

    async categoryCollectionIds(): Promise<number[]> {
        const rows: Array<{ id: number }> = await this.connection.rawConnection.getRepository(Collection)
            .query(`SELECT id FROM collection WHERE filters LIKE $1 ORDER BY id`, [`%"${footwearCategoryFilter.code}"%`]);
        return rows.map(row => Number(row.id));
    }
}
