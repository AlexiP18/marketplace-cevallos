import { defineDashboardExtension } from '@vendure/dashboard';

import { AdministratorPasswordBlock } from './administrator-password';
import './administrator-password.css';

defineDashboardExtension({
    pageBlocks: [
        {
            id: 'administrator-password',
            title: 'Cambiar contraseña',
            location: { pageId: 'profile', column: 'main', position: { blockId: 'main-form', order: 'after' } },
            component: AdministratorPasswordBlock,
        },
    ],
});
