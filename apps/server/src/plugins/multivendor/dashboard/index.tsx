import { defineDashboardExtension } from '@vendure/dashboard';
import { Store } from 'lucide-react';

import { financialInstitutionsRoute } from './financial-institutions';
import { sellerProfileList } from './seller-profile-list';
import { sellerProfileCreate } from './seller-profile-create';
import { sellerProfileDetail } from './seller-profile-detail';
import { sellerProfileEdit } from './seller-profile-edit';
import { AdministratorPersonalProfileBlock } from './administrator-personal-profile';
import { CombinedShippingPreference } from './combined-shipping-preference';
import { warehouseUsersRoute } from './warehouse-users';
import { digitalWalletsRoute } from './digital-wallets';
import { myWarehouseRoute, myWarehouseStorefrontRoute } from './my-warehouse';
import { sizeChartRoute } from './size-chart';
import { SuperadminDashboardScope, superadminSectionIcon } from './superadmin-navigation';
import { WarehouseLoginIntro, MarketplaceLoginBrand, MarketplaceToolbarBrand } from './warehouse-login-intro';
import './navigation-scope.css';
import './responsive.css';

defineDashboardExtension({
    login: { logo: { component: MarketplaceLoginBrand }, beforeForm: { component: WarehouseLoginIntro } },
    toolbarItems: [{ id: 'cevallos-brand', component: MarketplaceToolbarBrand, position: { itemId: 'alerts', order: 'before' } }],
    customProviders: [{ id: 'superadmin-dashboard-scope', location: 'layout', component: SuperadminDashboardScope }],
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
            id: 'combined-shipping-preference',
            title: 'Envío conjunto',
            location: { pageId: 'shipping-method-list', column: 'full', position: { blockId: 'list-table', order: 'before' } },
            component: CombinedShippingPreference,
        },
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
