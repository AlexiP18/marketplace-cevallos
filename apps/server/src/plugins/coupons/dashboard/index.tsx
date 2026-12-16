import { defineDashboardExtension } from '@vendure/dashboard';
import { addSectionMenuItems } from '../../shared/dashboard/section-menu';
import { couponsMenuItem, couponsRoute } from './coupons-page';

defineDashboardExtension({
    routes: [couponsRoute],
    // ECOMM-234: `coupons` se registra antes que `multivendor`; un `navMenuItem` en la ruta se perdía.
    navSections: addSectionMenuItems('multivendor', [couponsMenuItem]),
});
