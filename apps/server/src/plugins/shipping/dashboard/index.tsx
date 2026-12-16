import { defineDashboardExtension } from '@vendure/dashboard';

import { HiddenDashboardField } from '../../shared/dashboard/hidden-field';
import { NotificationCenter } from './notification-center';
import { notificationsRoute } from './notifications-page';
import { ProductPairWeightBlock } from './product-pair-weight-block';
import { shippingRoute } from './shipping-page';

defineDashboardExtension({
    routes: [shippingRoute, notificationsRoute],
    // ECOMM-230: la campana del encabezado abre el panel de notificaciones; las demás alertas siguen dentro de él.
    toolbarItems: [{ id: 'notification-center', component: NotificationCenter, position: { itemId: 'alerts', order: 'replace' } }],
    // ECOMM-187: el peso por par del producto va en su propio bloque; su celda en «Campos personalizados» se oculta.
    customFormComponents: { customFields: [{ id: 'pair-weight-hidden-field', component: HiddenDashboardField }] },
    pageBlocks: [{
        id: 'product-pair-weight',
        title: 'Peso por par con caja',
        // Antes del bloque de facetas, que el catálogo reemplaza por «Clasificación»: así queda justo encima de ella.
        location: { pageId: 'product-detail', column: 'side', position: { blockId: 'facet-values', order: 'before' } },
        component: ProductPairWeightBlock,
    }],
});
