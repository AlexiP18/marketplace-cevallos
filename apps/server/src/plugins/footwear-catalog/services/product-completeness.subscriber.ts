import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { EventBus, Product, ProductAsset, ProductEvent, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { ProductCodeService } from './product-code.service';
import { MAX_PRODUCT_ASSETS, missingProductData, missingProductMessage, tooManyAssetsMessage, type ProductSnapshot } from '../product-rules';

type ProductInput = { customFields?: unknown; translations?: unknown; assetIds?: unknown } | undefined;

/**
 * ECOMM-187: el servidor rechaza, dentro de la misma transacción, un producto guardado por la Admin API con más de 4
 * fotos o sin sus datos obligatorios. Las fotos se revisan al crear, al cambiarlas (`assetIds`) o al guardar la ficha;
 * los datos obligatorios, al crear o al guardar la ficha (la petición trae `customFields` o `translations`). Habilitar o
 * deshabilitar desde la lista sigue funcionando en productos anteriores incompletos o con más de 4 fotos. No aplica a
 * procesos internos sin petición HTTP (semillas, trabajos del Worker) ni a la
 * publicación automática por el estado del taller.
 */
@Injectable()
export class ProductCompletenessSubscriber implements OnApplicationBootstrap {
    constructor(private events: EventBus, private connection: TransactionalConnection, private codes: ProductCodeService) {}

    onApplicationBootstrap() {
        this.events.registerBlockingEventHandler({
            event: ProductEvent,
            id: 'footwear-product-completeness',
            handler: async event => {
                if (event.type === 'deleted' || !this.appliesTo(event.ctx)) return;
                const input = event.input as ProductInput;
                // Habilitar, deshabilitar o asignar a un canal no revisa nada: un producto anterior con más de 4 fotos
                // o incompleto se sigue pudiendo deshabilitar. Las fotos se revisan al crear, al cambiarlas o al guardar
                // la ficha; los datos obligatorios, al crear o al guardar la ficha.
                const savesForm = event.type === 'created' || Boolean(input?.customFields || input?.translations);
                if (!savesForm && !input?.assetIds) return;
                const assets = await this.connection.getRepository(event.ctx, ProductAsset).count({ where: { productId: event.entity.id } });
                if (assets > MAX_PRODUCT_ASSETS) throw new UserInputError(tooManyAssetsMessage(assets));
                if (!savesForm) return;
                const product = await this.connection.getRepository(event.ctx, Product).findOne({ where: { id: event.entity.id }, relations: ['translations'] });
                if (!product) return;
                const missing = missingProductData(productSnapshot(product, assets));
                if (missing.length) throw new UserInputError(missingProductMessage(missing));
                // ECOMM-219: al crear o guardar la ficha, el código no puede ser el de otro producto del almacén.
                await this.codes.assertUnique(event.ctx, product);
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
