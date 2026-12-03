import { Administrator, RequestContext, User, VendureEvent } from '@vendure/core';

/** ECOMM-132: un administrador pidió restablecer su contraseña del dashboard; `user` trae el token recién creado. */
export class AdministratorPasswordResetEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public user: User, public administrator: Administrator) {
        super();
    }
}
