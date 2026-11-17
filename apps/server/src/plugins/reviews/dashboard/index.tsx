import { defineDashboardExtension } from '@vendure/dashboard';
import { reviewsRoute } from './reviews-page';

defineDashboardExtension({
    routes: [reviewsRoute],
});
