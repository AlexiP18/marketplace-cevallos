import { defineDashboardExtension } from '@vendure/dashboard';
import { reputationRoute } from './reputation-page';

defineDashboardExtension({
    routes: [reputationRoute],
});
