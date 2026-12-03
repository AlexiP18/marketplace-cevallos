import { defineDashboardExtension } from '@vendure/dashboard';
import { couponsRoute } from './coupons-page';

defineDashboardExtension({
    routes: [couponsRoute],
});
