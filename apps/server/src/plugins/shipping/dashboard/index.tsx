import { defineDashboardExtension } from '@vendure/dashboard';

import { notificationsRoute, unreadNotificationsAlert } from './notifications-page';
import { shippingRoute } from './shipping-page';

defineDashboardExtension({
    routes: [shippingRoute, notificationsRoute],
    alerts: [unreadNotificationsAlert],
});
