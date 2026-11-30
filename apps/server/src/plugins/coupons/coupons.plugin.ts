import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { couponsAdminApi } from './api/coupons.graphql';
import { AdminCouponResolver } from './api/coupons.resolver';
import { MarketplaceCoupon } from './entities/marketplace-coupon.entity';
import { CouponService } from './services/coupon.service';

/**
 * Cupones de descuento de cada taller (ECOMM-157). Exporta `CouponService` para que el checkout del marketplace aplique
 * un cupón al pedido de un taller en el paso «Pago».
 */
@VendurePlugin({
    imports: [PluginCommonModule, MultivendorPlugin],
    entities: [MarketplaceCoupon],
    providers: [CouponService],
    exports: [CouponService],
    adminApiExtensions: { schema: couponsAdminApi, resolvers: [AdminCouponResolver] },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class CouponsPlugin {}
