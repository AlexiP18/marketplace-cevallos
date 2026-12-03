import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { EventBus, Product, ProductAsset, ProductEvent, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { MAX_PRODUCT_ASSETS, missingProductData, missingProductMessage, tooManyAssetsMessage, type ProductSnapshot } from '../product-rules';

type ProductInput = { customFields?: unknown; translations?: unknown; assetIds?: unknown } | undefined;

/**
 * ECOMM-187: el servidor rechaza, dentro de la misma transacción, un producto guardado por la Admin API con más de 4
 * fotos o sin sus datos obligatorios. Solo revisa los datos obligatorios al crear o al guardar la ficha (la petición
 * trae `customFields` o `translations`): habilitar o deshabilitar desde la lista sigue funcionando en productos
 * anteriores incompletos. No aplica a procesos internos sin petición HTTP (semillas, trabajos del Worker) ni a la
 * publicación automática por el estado del taller.
 */
@Injectable()
export class ProductCompletenessSubscriber implements OnApplicationBootstrap {
    constructor(private events: EventBus, private connection: TransactionalConnection) {}

    onApplicationBootstrap() {
        this.events.registerBlockingEventHandler({
            event: ProductEvent,
            id: 'footwear-product-completeness',
            handler: async event => {
                if (event.type === 'deleted' || !this.appliesTo(event.ctx)) return;
                const input = event.input as ProductInput;
                const assets = await this.connection.getRepository(event.ctx, ProductAsset).count({ where: { productId: event.entity.id } });
                if (assets > MAX_PRODUCT_ASSETS) throw new UserInputError(tooManyAssetsMessage(assets));
                if (event.type !== 'created' && !input?.customFields && !input?.translations) return;
                const product = await this.connection.getRepository(event.ctx, Product).findOne({ where: { id: event.entity.id }, relations: ['translations'] });
                if (!product) return;
                const missing = missingProductData(productSnapshot(product, assets));
                if (missing.length) throw new UserInputError(missingProductMessage(missing));
            },
        });
    }

    private appliesTo(ctx: RequestContext) {
        return ctx.apiType === 'admin' && Boolean(ctx.req) && !(ctx as RequestContext & { marketplacePublication?: boolean }).marketplacePublication;
    }
}

export function productSnapshot(product: Pick<Product, 'translations' | 'customFields'>, assetCount: number): ProductSnapshot {
    const fields = (product.customFields ?? {}) as Record<string, unknown>;
    const list = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null);
    const text = (value: unknown) => (typeof value === 'string' ? value : null);
    const number = (value: unknown) => (typeof value === 'number' ? value : null);
    return {
        names: (product.translations ?? []).map(translation => translation.name),
        codigo: text(fields.codigo),
        assetCount,
        genero: text(fields.genero),
        tipo: text(fields.tipo),
        estilo: text(fields.estilo),
        combinacionesColores: Array.isArray(fields.combinacionesColores) ? fields.combinacionesColores : null,
        precioBase: number(fields.precioBase),
        rangoTallas: list(fields.rangoTallas),
        capellada: list(fields.capellada),
        suela: list(fields.suela),
        pesoParKg: number(fields.pesoParKg),
    };
}
