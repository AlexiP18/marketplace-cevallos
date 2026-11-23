import { defineDashboardExtension } from '@vendure/dashboard';

import { shippingRoute } from './shipping-page';

defineDashboardExtension({
    routes: [shippingRoute],
});
