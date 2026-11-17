import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { EventBus, Logger } from '@vendure/core';
import { filter } from 'rxjs/operators';
import { SellerRegisteredEvent } from '../../multivendor/events/seller-registered.event';
import { SellerProfileStatus } from '../../multivendor/types';
import { SupportService } from '../../support/services/support.service';
import { SellerRegistrationAdminNoticeEvent } from '../events/seller-registration-admin-notice.event';

const loggerCtx = 'SellerRegistrationNotifier';

/**
 * ECOMM-100: el aviso «Nueva solicitud de taller» va al correo de soporte técnico (Ayuda y soporte, ECOMM-85), que el
 * superadministrador cambia desde el dashboard. EmailPlugin no puede esperar datos en su filtro, así que este servicio
 * busca el correo y solo publica el evento del aviso si existe: sin correo de soporte no hay aviso ni error.
 */
@Injectable()
export class SellerRegistrationNotifier implements OnApplicationBootstrap {
    constructor(private eventBus: EventBus, private support: SupportService) {}

    onApplicationBootstrap() {
        this.eventBus
            .ofType(SellerRegisteredEvent)
            .pipe(filter(event => event.profile.status === SellerProfileStatus.PENDING_APPROVAL))
            .subscribe(event => void this.notify(event));
    }

    async notify(event: SellerRegisteredEvent) {
        try {
            const recipient = (await this.support.contact(event.ctx))?.email?.trim();
            if (recipient) await this.eventBus.publish(new SellerRegistrationAdminNoticeEvent(event.ctx, event.profile, recipient));
        } catch (error) {
            Logger.warn(`No se pudo preparar el aviso de la solicitud de ${event.profile.businessName}: ${error instanceof Error ? error.message : String(error)}`, loggerCtx);
        }
    }
}
