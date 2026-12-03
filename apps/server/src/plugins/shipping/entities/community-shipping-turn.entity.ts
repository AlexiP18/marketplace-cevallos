import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';

/**
 * ECOMM-138: turno del envío comunitario. En cada ciclo, cada almacén adscrito consolida un envío, elegido al azar
 * entre los que aún no tuvieron turno; cuando todos lo tuvieron, empieza el ciclo siguiente. Un pedido tiene un solo
 * turno (`aggregateOrderId` único), aunque su envío se recalcule.
 */
@Entity('community_shipping_turn')
export class CommunityShippingTurn extends VendureEntity {
    constructor(input?: DeepPartial<CommunityShippingTurn>) { super(input); }

    @Column({ type: 'int' }) round: number;
    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) aggregateOrderId: number;
}
