import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { footwearCustomFields } from './catalog-custom-fields';
import { MarketplaceHiddenProduct } from './entities/hidden-seller-product.entity';
import { CatalogPublicationService } from './services/catalog-publication.service';
import { VariantSkuSubscriber } from './services/variant-sku.subscriber';
import { CatalogAttribute } from './services/catalog-attribute';
import { PublicCatalogService } from './services/public-catalog.service';
import { FootwearFiltersResolver } from './api/footwear-filters.resolver';
import { footwearFiltersSchema, footwearShopApiSchema } from './api/footwear-catalog.graphql';

@VendurePlugin({
    imports: [PluginCommonModule],
    entities: [MarketplaceHiddenProduct],
    providers: [VariantSkuSubscriber, CatalogPublicationService, CatalogAttribute, PublicCatalogService],
    exports: [CatalogAttribute],
    shopApiExtensions: { schema: footwearShopApiSchema, resolvers: [FootwearFiltersResolver] },
    adminApiExtensions: { schema: footwearFiltersSchema },
    dashboard: './dashboard/index.tsx',
    configuration: config => {
        for (const entity of ['Product', 'ProductVariant', 'ProductOption'] as const) {
            config.customFields[entity] = [...(config.customFields[entity] || []), ...(footwearCustomFields[entity] || [])];
        }
        return config;
    },
    compatibility: '^3.0.0',
})
export class FootwearCatalogPlugin {}
