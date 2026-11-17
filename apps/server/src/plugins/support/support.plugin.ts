import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import { supportAdminApi, supportShopApi } from './api/support.graphql';
import { AdminSupportResolver, ShopSupportResolver } from './api/support.resolver';
import { SupportContact, SupportFaq } from './entities/support.entity';
import { SupportService } from './services/support.service';

/** Ayuda y soporte (ECOMM-85): preguntas frecuentes de compradores y talleres, y contactos de soporte técnico. */
@VendurePlugin({
    imports: [PluginCommonModule],
    entities: [SupportFaq, SupportContact],
    providers: [SupportService],
    // ECOMM-100: notificaciones lee el correo de soporte para el aviso de solicitudes de talleres.
    exports: [SupportService],
    shopApiExtensions: { schema: supportShopApi, resolvers: [ShopSupportResolver] },
    adminApiExtensions: { schema: supportAdminApi, resolvers: [AdminSupportResolver] },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class SupportPlugin {}
