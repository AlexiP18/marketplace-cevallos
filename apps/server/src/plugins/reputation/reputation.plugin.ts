import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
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
    imports: [PluginCommonModule, MultivendorPlugin],
    entities: [ReputationStrike],
    providers: [ReputationService],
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
