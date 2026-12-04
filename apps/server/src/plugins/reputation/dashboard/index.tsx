import { defineDashboardExtension } from '@vendure/dashboard';
import { reputationRoute } from './reputation-page';
import { StrikeNoticeProvider } from './strike-notice';

defineDashboardExtension({
    routes: [reputationRoute],
    // Revisión del 2026-12-04: aviso en vivo de strikes a clientes para el GAD Cevallos.
    customProviders: [{ id: 'reputation-strike-notice', location: 'layout', component: StrikeNoticeProvider }],
});
