import { defineDashboardExtension } from '@vendure/dashboard';
import { Store } from 'lucide-react';

import { financialInstitutionsRoute } from './financial-institutions';
import { sellerProfileList } from './seller-profile-list';
import { sellerProfileCreate } from './seller-profile-create';
import { sellerProfileDetail } from './seller-profile-detail';
import { sellerProfileEdit } from './seller-profile-edit';
import { AdministratorPersonalProfileBlock } from './administrator-personal-profile';
import { warehouseUsersRoute } from './warehouse-users';
import { digitalWalletsRoute } from './digital-wallets';
import { myWarehouseRoute, myWarehouseStorefrontRoute } from './my-warehouse';
import { sizeChartRoute } from './size-chart';
import { SuperadminDashboardScope, superadminSectionIcon } from './superadmin-navigation';
import { PendingRegistrationsNotice } from './pending-registrations-notice';
import { WarehouseLoginIntro, MarketplaceLoginBrand, MarketplaceToolbarBrand } from './warehouse-login-intro';
import { WarehouseWelcome, WarehouseWelcomeButton } from './warehouse-welcome';
import { WarehouseGuidedTours, WarehouseTourMenu } from './warehouse-guided-tours';
import { DashboardOfflineNotice } from '../../shared/dashboard/offline-notice';
import './navigation-scope.css';
import './responsive.css';

defineDashboardExtension({
    login: { logo: { component: MarketplaceLoginBrand }, beforeForm: { component: WarehouseLoginIntro } },
    toolbarItems: [
        { id: 'cevallos-brand', component: MarketplaceToolbarBrand, position: { itemId: 'alerts', order: 'before' } },
        // ECOMM-196: recorridos guiados del almacén.
        { id: 'warehouse-tour-menu', component: WarehouseTourMenu, position: { itemId: 'alerts', order: 'before' } },
        // ECOMM-198: «Guía de inicio · N de 8», hasta completar los pasos.
        { id: 'warehouse-welcome-progress', component: WarehouseWelcomeButton, position: { itemId: 'warehouse-tour-menu', order: 'before' } },
    ],
    customProviders: [
        { id: 'superadmin-dashboard-scope', location: 'layout', component: SuperadminDashboardScope },
        { id: 'superadmin-pending-registrations-notice', location: 'layout', component: PendingRegistrationsNotice },
        // ECOMM-195: guía de bienvenida del dueño del taller, la primera vez que entra.
        { id: 'warehouse-welcome', location: 'layout', component: WarehouseWelcome },
        { id: 'warehouse-guided-tours', location: 'layout', component: WarehouseGuidedTours },
        // ECOMM-230: aviso «Sin conexión a internet» en todo el dashboard.
        { id: 'dashboard-offline-notice', location: 'layout', component: DashboardOfflineNotice },
    ],
    navSections: [
        {
            id: 'multivendor',
            title: 'Multivendedor',
            icon: Store,
            order: 50,
        },
    ],
    routes: [myWarehouseRoute, myWarehouseStorefrontRoute, sizeChartRoute, sellerProfileList, sellerProfileCreate, sellerProfileDetail, sellerProfileEdit, financialInstitutionsRoute, warehouseUsersRoute, digitalWalletsRoute],
    pageBlocks: [
        {
            id: 'administrator-personal-profile',
            title: 'Datos personales',
            location: { pageId: 'profile', column: 'side', position: { blockId: 'main-form', order: 'after' } },
            component: AdministratorPersonalProfileBlock,
        },
    ],
});

defineDashboardExtension({
    navSections: config => ({
        sections: config.sections.map(section => ({
            ...section,
            icon: superadminSectionIcon(section.id, section.icon),
        })),
    }),
});
