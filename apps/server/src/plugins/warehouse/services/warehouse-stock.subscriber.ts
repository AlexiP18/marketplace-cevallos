import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { EventBus, StockMovementEvent, TransactionalConnection, UserInputError } from '@vendure/core';
import { WarehouseShelf } from '../entities/warehouse-shelf.entity';
import { WarehouseMovementNote } from '../entities/warehouse-movement-note.entity';

@Injectable()
export class WarehouseStockSubscriber implements OnApplicationBootstrap {
    constructor(private events: EventBus, private connection: TransactionalConnection) {}

    onApplicationBootstrap() {
        this.events.registerBlockingEventHandler({
            event: StockMovementEvent,
            id: 'warehouse-kardex-actor',
            handler: async event => {
                const directAdjustments = event.stockMovements.filter(movement => movement.type === 'ADJUSTMENT');
                if (directAdjustments.length && !(event.ctx as typeof event.ctx & { warehouseStockWrite?: boolean }).warehouseStockWrite) {
                    // Toda variante de un taller se gestiona en Bodega, tenga o no perchas: el stock fuera de percha
                    // no se vende, así que un ajuste nativo dejaría pares invisibles para la tienda y sin kardex de Bodega.
                    const managed = await this.connection.getRepository(event.ctx, WarehouseShelf).query(
                        `SELECT 1 FROM product_variant_channels_channel vc JOIN seller_profile sp ON sp."channelId" = vc."channelId"
                         WHERE vc."productVariantId" = ANY($1::int[]) LIMIT 1`,
                        [directAdjustments.map(movement => Number(movement.productVariant.id))]);
                    if (managed.length) throw new UserInputError('El stock de los talleres se registra en Bodega → Recepción y perchas, indicando una percha y una referencia. Si el taller aún no tiene perchas, crea primero una.');
                }
                if ((event.ctx as typeof event.ctx & {warehouseNotesRecorded?:boolean}).warehouseNotesRecorded) return;
                const notes = event.stockMovements.map(movement => ({
                    stockMovementId: Number(movement.id), actorUserId: Number(event.ctx.activeUserId || 0),
                    operation: movement.type, reason: '',
                }));
                if (notes.length) await this.connection.getRepository(event.ctx, WarehouseMovementNote)
                    .createQueryBuilder().insert().values(notes).orIgnore().execute();
            },
        });
    }
}
