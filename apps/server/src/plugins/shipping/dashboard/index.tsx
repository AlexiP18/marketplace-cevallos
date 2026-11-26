import { defineDashboardExtension } from '@vendure/dashboard';

import { notificationsRoute, unreadNotificationsAlert } from './notifications-page';
import { PairWeightLbInput } from './pair-weight-input';
import { shippingRoute } from './shipping-page';

defineDashboardExtension({
    routes: [shippingRoute, notificationsRoute],
    alerts: [unreadNotificationsAlert],
    // ECOMM-138: el peso por par del producto se escribe en libras.
    customFormComponents: { customFields: [{ id: 'pair-weight-lb-input', component: PairWeightLbInput }] },
});
