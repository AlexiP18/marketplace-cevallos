import { RequestContext, VendureEvent } from '@vendure/core';
import type { EmailSellerProfile } from '../email-content';

/**
 * Aviso de solicitud de taller para el administrador (ECOMM-100). Solo se publica si hay correo de soporte
 * configurado en Ayuda y soporte; `recipient` es ese correo en el momento de la solicitud.
 */
export class SellerRegistrationAdminNoticeEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public profile: EmailSellerProfile, public recipient: string) {
        super();
    }
}
