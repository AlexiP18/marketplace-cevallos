import { defineDashboardExtension } from '@vendure/dashboard';
import { addSectionMenuItems } from '../../shared/dashboard/section-menu';
import { campaignsMenuItem, campaignsRoute, pendingCampaignAlert } from './campaigns-page';

defineDashboardExtension({
    routes: [campaignsRoute],
    // ECOMM-234: `campaigns` se registra antes que `multivendor`; el ítem se agrega con `navSections`.
    navSections: addSectionMenuItems('multivendor', [campaignsMenuItem]),
    alerts: [pendingCampaignAlert],
});
