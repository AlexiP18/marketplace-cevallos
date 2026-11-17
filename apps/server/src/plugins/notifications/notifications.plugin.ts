import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { NotificationDataService } from './services/notification-data.service';

/**
 * Correos transaccionales (ECOMM-87). Los manejadores y el generador se configuran en EmailPlugin
 * (`calzarteEmailHandlers`, `RgeEmailGenerator`); este plugin aporta el servicio de lectura que usan.
 */
@VendurePlugin({
    imports: [PluginCommonModule, MultivendorPlugin],
    providers: [NotificationDataService],
    exports: [NotificationDataService],
    compatibility: '^3.0.0',
})
export class NotificationsPlugin {}
