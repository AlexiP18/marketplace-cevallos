import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { ShippingPlugin } from '../shipping/shipping.plugin';
import { campaignsAdminApi, campaignsShopApi } from './api/campaigns.graphql';
import { AdminCampaignResolver, ShopCampaignResolver } from './api/campaigns.resolver';
import { SeasonCampaign } from './entities/season-campaign.entity';
import { SeasonCampaignWorkshop } from './entities/season-campaign-workshop.entity';
import { campaignWorkshopDiscount, campaignWorkshopFreeShipping } from './promotion-actions';
import { CampaignService } from './services/campaign.service';

/**
 * Campañas de temporada del superadministrador (ECOMM-235). Exporta `CampaignService` para que la estrategia del
 * marketplace reparta el envío gratis al reservar.
 */
@VendurePlugin({
    imports: [PluginCommonModule, MultivendorPlugin, ShippingPlugin],
    entities: [SeasonCampaign, SeasonCampaignWorkshop],
    providers: [CampaignService],
    exports: [CampaignService],
    adminApiExtensions: { schema: campaignsAdminApi, resolvers: [AdminCampaignResolver] },
    shopApiExtensions: { schema: campaignsShopApi, resolvers: [ShopCampaignResolver] },
    configuration: config => {
        config.promotionOptions.promotionActions.push(campaignWorkshopDiscount, campaignWorkshopFreeShipping);
        return config;
    },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class CampaignsPlugin {}
