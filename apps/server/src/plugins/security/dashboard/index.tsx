import { defineDashboardExtension } from '@vendure/dashboard';

import { AdministratorPasswordBlock } from './administrator-password';
import { AdministratorPasswordRecovery } from './password-recovery';
import './administrator-password.css';

defineDashboardExtension({
    // ECOMM-132: bajo el formulario; el multivendedor define el logo y la introducción (`beforeForm`).
    login: { afterForm: { component: AdministratorPasswordRecovery } },
    pageBlocks: [
        {
            id: 'administrator-password',
            title: 'Cambiar contraseña',
            location: { pageId: 'profile', column: 'main', position: { blockId: 'main-form', order: 'after' } },
            component: AdministratorPasswordBlock,
        },
    ],
});
