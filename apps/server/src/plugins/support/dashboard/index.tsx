import { defineDashboardExtension } from '@vendure/dashboard';
import { supportRoute } from './support-page';

defineDashboardExtension({
    routes: [supportRoute],
});
