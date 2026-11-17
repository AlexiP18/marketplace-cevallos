import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { reviewsAdminApi, reviewsShopApi } from './api/reviews.graphql';
import { AdminReviewResolver, ShopReviewResolver } from './api/review.resolver';
import { Review } from './entities/review.entity';
import { ReviewService } from './services/review.service';

/** Reseñas y calificaciones de productos y talleres (ECOMM-78). Usa el perfil de taller exportado por multivendedor. */
@VendurePlugin({
    imports: [PluginCommonModule, MultivendorPlugin],
    entities: [Review],
    providers: [ReviewService],
    shopApiExtensions: { schema: reviewsShopApi, resolvers: [ShopReviewResolver] },
    adminApiExtensions: { schema: reviewsAdminApi, resolvers: [AdminReviewResolver] },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class ReviewsPlugin {}
