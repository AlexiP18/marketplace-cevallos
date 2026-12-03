import { PaymentModalitiesResolver } from './api/payment-modalities.resolver';
import { PluginCommonModule, Type, VendurePlugin } from '@vendure/core';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { CustomerListOrderInterceptor } from './customer-list-order.interceptor';
import { adminApiExtensions } from './api/admin.graphql';
import { AdminSellerProfileResolver } from './api/admin-seller-profile.resolver';
import { shopApiExtensions } from './api/shop.graphql';
import { ScopedChannelSellerResolver } from './api/scoped-channel-seller.resolver';
import { ShopProductWorkshopResolver, ShopSellerRegistrationResolver } from './api/shop-seller-registration.resolver';
import { MULTIVENDOR_PLUGIN_OPTIONS } from './constants';
import { SellerProfile } from './entities/seller-profile.entity';
import { FinancialInstitution } from './entities/financial-institution.entity';
import { AdministratorPersonalProfile } from './entities/administrator-personal-profile.entity';
import { AdministratorPersonalProfileService } from './services/administrator-personal-profile.service';
import { SellerAdministratorPhotoResolver } from './api/seller-administrator-photo.resolver';
import { WarehouseUserResolver } from './api/warehouse-user.resolver';
import { WarehouseUser } from './entities/warehouse-user.entity';
import { WarehouseUserService } from './services/warehouse-user.service';
import { WorkshopStorefront } from './entities/workshop-storefront.entity';
import { WorkshopStorefrontService } from './services/workshop-storefront.service';
import { AdminWorkshopStorefrontResolver, ShopWorkshopStorefrontResolver } from './api/workshop-storefront.resolver';
import { WorkshopSizeChart } from './entities/workshop-size-chart.entity';
import { WorkshopSizeChartService } from './services/workshop-size-chart.service';
import { AdminWorkshopSizeChartResolver, ShopWorkshopSizeChartResolver } from './api/workshop-size-chart.resolver';
import { SellerProfileService } from './services/seller-profile.service';
import { SellerRegistrationService } from './services/seller-registration.service';
import { SellerConsentService } from './services/seller-consent.service';
import { SellerConsent } from './entities/seller-consent.entity';
import { MultivendorPluginOptions } from './types';
import { SellerStatusAuthenticationStrategy } from './seller-status-authentication';

@VendurePlugin({
    imports: [PluginCommonModule],
    entities: [SellerProfile, FinancialInstitution, AdministratorPersonalProfile, WarehouseUser, WorkshopStorefront, WorkshopSizeChart, SellerConsent],
    providers: [
        SellerRegistrationService,
        SellerConsentService,
        SellerProfileService,
        AdministratorPersonalProfileService,
        WarehouseUserService,
        WorkshopStorefrontService,
        WorkshopSizeChartService,
        { provide: APP_INTERCEPTOR, useClass: CustomerListOrderInterceptor },
        {
            provide: MULTIVENDOR_PLUGIN_OPTIONS,
            useFactory: () => MultivendorPlugin.options,
        },
    ],
    // ECOMM-147: el contacto público del taller se usa en el avance del pedido (Marketplace).
    exports: [SellerProfileService, WorkshopStorefrontService],
    shopApiExtensions: {
        schema: shopApiExtensions,
        resolvers: [PaymentModalitiesResolver, ShopSellerRegistrationResolver, ShopProductWorkshopResolver, ShopWorkshopStorefrontResolver, ShopWorkshopSizeChartResolver],
    },
    adminApiExtensions: {
        schema: adminApiExtensions,
        resolvers: [PaymentModalitiesResolver, AdminSellerProfileResolver, SellerAdministratorPhotoResolver, WarehouseUserResolver, ScopedChannelSellerResolver, AdminWorkshopStorefrontResolver, AdminWorkshopSizeChartResolver],
    },
    // Auditoría S1: el dashboard solo deja entrar a los talleres activos (y a su personal).
    configuration: config => {
        config.authOptions.adminAuthenticationStrategy = [
            new SellerStatusAuthenticationStrategy(),
            ...config.authOptions.adminAuthenticationStrategy.filter(strategy => strategy.name !== 'native'),
        ];
        return config;
    },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class MultivendorPlugin {
    static options: MultivendorPluginOptions = {};

    static init(options: MultivendorPluginOptions = {}): Type<MultivendorPlugin> {
        this.options = options;
        return MultivendorPlugin;
    }
}
