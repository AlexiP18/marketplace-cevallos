import { defineDashboardExtension } from '@vendure/dashboard';
import { reputationRoute } from './reputation-page';
import { StrikeNoticeProvider } from './strike-notice';
import { WorkshopStrikeNoticeProvider } from './workshop-strike-notice';

defineDashboardExtension({
    routes: [reputationRoute],
    // Revisión del 2026-12-04: aviso en vivo de strikes a clientes para el GAD Cevallos.
    customProviders: [
        { id: 'reputation-strike-notice', location: 'layout', component: StrikeNoticeProvider },
        // ECOMM-247: aviso en vivo al personal del taller que recibió un strike.
        { id: 'reputation-workshop-strike-notice', location: 'layout', component: WorkshopStrikeNoticeProvider },
    ],
});
