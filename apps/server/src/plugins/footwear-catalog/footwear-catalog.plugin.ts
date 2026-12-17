import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { footwearCustomFields } from './catalog-custom-fields';
import { MarketplaceHiddenProduct } from './entities/hidden-seller-product.entity';
import { WorkshopCatalogValue } from './entities/workshop-catalog-value.entity';
import { WorkshopVocabularyService } from './services/workshop-vocabulary.service';
import { WorkshopVocabularyResolver } from './api/workshop-vocabulary.resolver';
import { PriceTaxResolver } from './api/price-tax.resolver';
import { PriceTaxService } from './services/price-tax.service';
import { CombinationChoiceResolver } from './api/combination-choice.resolver';
import { FootwearCombinationChoice } from './entities/combination-choice.entity';
import { CombinationChoiceService } from './services/combination-choice.service';
import { VariantRemovalSubscriber } from './services/variant-removal.subscriber';
import { ProductCodeResolver } from './api/product-code.resolver';
import { ProductCodeService } from './services/product-code.service';
import { replaceProductDuplicator } from './product-duplicator';
import { VariantGridResolver } from './api/variant-grid.resolver';
import { VariantGridService } from './services/variant-grid.service';
import { VariantPricingService } from './services/variant-pricing.service';
import { VariantPricingResolver } from './api/variant-pricing.resolver';
import { CatalogPublicationService } from './services/catalog-publication.service';
import { VariantSkuSubscriber } from './services/variant-sku.subscriber';
import { CatalogAttribute } from './services/catalog-attribute';
import { PublicCatalogService } from './services/public-catalog.service';
import { FootwearFiltersResolver } from './api/footwear-filters.resolver';
import { VariantStockResolver } from './api/variant-stock.resolver';
import gql from 'graphql-tag';
import { footwearFiltersSchema, footwearShopApiSchema, workshopVocabularyAdminSchema } from './api/footwear-catalog.graphql';
import { footwearCategoryFilter } from './footwear-category.filter';
import { FootwearCategorySyncService } from './services/footwear-category-sync.service';
import { ProductCompletenessSubscriber } from './services/product-completeness.subscriber';

@VendurePlugin({
    imports: [PluginCommonModule],
    entities: [MarketplaceHiddenProduct, WorkshopCatalogValue, FootwearCombinationChoice],
    providers: [VariantSkuSubscriber, CatalogPublicationService, CatalogAttribute, PublicCatalogService, FootwearCategorySyncService, WorkshopVocabularyService, ProductCodeService, ProductCompletenessSubscriber, PriceTaxService, VariantGridService, VariantPricingService, CombinationChoiceService, VariantRemovalSubscriber],
    exports: [CatalogAttribute, WorkshopVocabularyService],
    shopApiExtensions: { schema: footwearShopApiSchema, resolvers: [FootwearFiltersResolver, VariantStockResolver] },
    adminApiExtensions: { schema: gql`${footwearFiltersSchema} ${workshopVocabularyAdminSchema}`, resolvers: [WorkshopVocabularyResolver, PriceTaxResolver, ProductCodeResolver, VariantGridResolver, VariantPricingResolver, CombinationChoiceResolver] },
    dashboard: './dashboard/index.tsx',
    configuration: config => {
        for (const entity of ['Product', 'ProductVariant', 'ProductOption'] as const) {
            config.customFields[entity] = [...(config.customFields[entity] || []), ...(footwearCustomFields[entity] || [])];
        }
        // Categorías por Género, Tipo y Estilo del producto (ECOMM-80).
        const filters = config.catalogOptions.collectionFilters;
        if (!filters.some(filter => filter.code === footwearCategoryFilter.code)) config.catalogOptions.collectionFilters = [...filters, footwearCategoryFilter];
        replaceProductDuplicator(config);
        return config;
    },
    compatibility: '^3.0.0',
})
export class FootwearCatalogPlugin {}
