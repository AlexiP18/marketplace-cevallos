import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { WarehousePlugin } from '../warehouse/warehouse.plugin';
import { ReputationCase } from './entities/reputation-case.entity';
import { ReputationCaseService } from './services/reputation-case.service';
import { reputationAdminApi, reputationShopApi } from './api/reputation.graphql';
import { AdminReputationResolver, ShopReputationResolver } from './api/reputation.resolver';
import { CustomerReputationAuthenticationStrategy, reputationOrderProcess } from './customer-reputation-authentication';
import { ReputationStrike } from './entities/reputation-strike.entity';
import { ReputationService } from './services/reputation.service';

/**
 * Reputación del marketplace (ECOMM-152): hasta 3 strikes por taller (los registra el GAD Cevallos) y por cliente (los
 * registran los talleres). Usa el perfil de taller exportado por multivendedor para bloquear y restituir talleres.
 */
@VendurePlugin({
    imports: [PluginCommonModule, MultivendorPlugin, WarehousePlugin],
    entities: [ReputationStrike, ReputationCase],
    providers: [ReputationService, ReputationCaseService],
    exports: [ReputationService],
    shopApiExtensions: { schema: reputationShopApi, resolvers: [ShopReputationResolver] },
    adminApiExtensions: { schema: reputationAdminApi, resolvers: [AdminReputationResolver] },
    configuration: config => {
        config.authOptions.shopAuthenticationStrategy = [
            new CustomerReputationAuthenticationStrategy(),
            ...config.authOptions.shopAuthenticationStrategy.filter(strategy => strategy.name !== 'native'),
        ];
        config.orderOptions.process = [...(config.orderOptions.process ?? []), reputationOrderProcess];
        return config;
    },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class ReputationPlugin {}
