import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { EventBus, ProductVariant, ProductVariantEvent, TransactionalConnection, UserInputError } from '@vendure/core';

/**
 * ECOMM-220: una variante con pares en el almacén (en recepción, en percha, alistados o aislados) o reservados por un
 * pedido no se elimina: sus cajas quedarían sin variante. La revisión corre dentro de la transacción que la elimina y vale
 * para todas las pantallas. Eliminar el producto entero sigue siendo una decisión aparte: ahí el producto ya está marcado
 * como eliminado cuando llegan sus variantes.
 */
@Injectable()
export class VariantRemovalSubscriber implements OnApplicationBootstrap {
    constructor(private events: EventBus, private connection: TransactionalConnection) {}

    onApplicationBootstrap() {
        this.events.registerBlockingEventHandler({
            event: ProductVariantEvent,
            id: 'footwear-variant-removal',
            handler: async ({ ctx, type, variants }) => {
                if (type !== 'deleted' || ctx.apiType !== 'admin' || !ctx.req || !variants.length) return;
                const held: Array<{ sku: string; pairs: string }> = await this.connection.getRepository(ctx, ProductVariant).query(
                    `SELECT v.sku, sum(greatest(l."stockOnHand", l."stockAllocated")) AS pairs
                       FROM product_variant v JOIN product p ON p.id = v."productId" AND p."deletedAt" IS NULL
                       JOIN stock_level l ON l."productVariantId" = v.id
                      WHERE v.id = ANY($1) GROUP BY v.id, v.sku HAVING sum(greatest(l."stockOnHand", l."stockAllocated")) > 0 ORDER BY v.sku`, [variants.map(variant => Number(variant.id))]);
                if (held.length) throw new UserInputError(heldVariantsMessage(held.map(row => ({ sku: row.sku, pairs: Number(row.pairs) }))));
            },
        });
    }
}

export function heldVariantsMessage(held: Array<{ sku: string; pairs: number }>) {
    const list = held.slice(0, 3).map(({ sku, pairs }) => `${sku} (${pairs === 1 ? '1 par' : `${pairs} pares`})`).join(', ');
    return `No se puede eliminar ${held.length === 1 ? 'una variante' : `${held.length} variantes`} con pares ingresados o en stock: ${list}${held.length > 3 ? ` y ${held.length - 3} más` : ''}. Primero vende esos pares o dalos de baja en Bodega.`;
}
