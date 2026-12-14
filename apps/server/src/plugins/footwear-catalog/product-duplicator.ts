import { defaultEntityDuplicators, EntityDuplicator, LanguageCode, Permission, type VendureConfig } from '@vendure/core';
import type { DuplicatingContext } from './services/product-code.service';

const original = defaultEntityDuplicators.find(duplicator => duplicator.code === 'product-duplicator') as EntityDuplicator<any> | undefined;

/**
 * ECOMM-219: «Duplicar» copia también el código del producto, que ya no se puede repetir. Este duplicador es el de
 * Vendure con una marca en la petición: ProductCodeService le pone a la copia un código propio en lugar de rechazarla.
 */
const productDuplicator = original && new EntityDuplicator({
    code: original.code,
    description: [{ languageCode: LanguageCode.es, value: 'Duplicar el producto' }],
    requiresPermission: [Permission.CreateProduct, Permission.CreateCatalog],
    forEntities: ['Product'],
    args: {
        includeVariants: { type: 'boolean', defaultValue: true, label: [{ languageCode: LanguageCode.es, value: 'Incluir las variantes' }] },
    },
    init: injector => original.init(injector),
    duplicate: ({ ctx, entityName, id, args }) => {
        (ctx as DuplicatingContext).footwearDuplicate = true;
        return original.duplicate({ ctx, entityName, id, args: [{ name: 'includeVariants', value: String(args.includeVariants) }] });
    },
});

export function replaceProductDuplicator(config: { entityOptions: VendureConfig['entityOptions'] }) {
    const duplicators = config.entityOptions?.entityDuplicators ?? defaultEntityDuplicators;
    if (!productDuplicator || !config.entityOptions) return;
    config.entityOptions.entityDuplicators = duplicators.map(duplicator => duplicator === original ? productDuplicator : duplicator);
}
