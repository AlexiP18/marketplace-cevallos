import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { SupportPlugin } from '../support/support.plugin';
import { NotificationDataService } from './services/notification-data.service';
import { SellerRegistrationNotifier } from './services/seller-registration-notifier.service';

/**
 * Correos transaccionales (ECOMM-87). Los manejadores y el generador se configuran en EmailPlugin
 * (`calzarteEmailHandlers`, `RgeEmailGenerator`); este plugin aporta el servicio de lectura que usan.
 */
@VendurePlugin({
    imports: [PluginCommonModule, MultivendorPlugin, SupportPlugin],
    providers: [NotificationDataService, SellerRegistrationNotifier],
    exports: [NotificationDataService],
    compatibility: '^3.0.0',
})
export class NotificationsPlugin {}
