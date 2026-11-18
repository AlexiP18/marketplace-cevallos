import { defineDashboardExtension } from '@vendure/dashboard';

import { addImageStorageMenuItem, cloudinaryFailureAlert, imageStorageRoute, storageQuotaAlert } from './image-storage';

defineDashboardExtension({
    routes: [imageStorageRoute],
    navSections: addImageStorageMenuItem,
    alerts: [cloudinaryFailureAlert, storageQuotaAlert],
});
