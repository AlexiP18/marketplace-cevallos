import { Injectable } from '@nestjs/common';
import { ForbiddenError, ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { In, IsNull } from 'typeorm';
import { CommunityShipment, CommunityShipmentMessage, ShippingNotification, type CommunityParticipant } from '../entities/community-shipment.entity';
import { CommunityShippingTurn } from '../entities/community-shipping-turn.entity';
import { nextInRotation } from '../shipping-rules';
import { SellerProfile } from '../../multivendor/entities/seller-profile.entity';
import { whatsappNumber } from '../../shared/ecuador-mobile';

/** Bloqueo de la asignación de turnos (pg_advisory_xact_lock): dos pedidos a la vez no toman el mismo turno. */
const TURN_LOCK = 1791779100;

type AttachedWorkshop = { channelId: string; workshop: string };

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
/** ECOMM-193: peso legible, sin decimales de más por la suma de pares. */
const kilograms = (value: number) => String(Math.round(value * 100) / 100);
/** ECOMM-193: estado del pedido de cada taller en el detalle del envío. */
export type ParticipantOrderState = 'AWAITING_PAYMENT' | 'PAID' | 'SHIPPED' | 'CANCELLED';
const SHIPPED_STATES = ['PartiallyShipped', 'Shipped', 'PartiallyDelivered', 'Delivered'];
export function participantOrderState(state: string | null | undefined): ParticipantOrderState | null {
    if (!state) return null;
    if (state === 'Cancelled') return 'CANCELLED';
    if (SHIPPED_STATES.includes(state)) return 'SHIPPED';
    return state === 'PaymentSettled' ? 'PAID' : 'AWAITING_PAYMENT';
}
const text = (value: string | null | undefined, max: number) => (value ?? '').trim().slice(0, max);

/**
 * ECOMM-118: coordinación de los envíos comunitarios entre almacenes y sus avisos. Cada almacén solo ve los envíos en
 * los que participa. ECOMM-190: cada taller entrega sus pares al almacén de turno desde «Pagos y despacho», y el almacén de
 * turno despacha el envío desde ahí (`WarehouseService.dispatchCommunity`).
 */
@Injectable()
export class CommunityShipmentService {
    constructor(private connection: TransactionalConnection) {}

    private async notify(ctx: RequestContext, channelIds: Array<string | number>, kind: string, title: string, body: string, shipmentId: number | null) {
        const repo = this.connection.getRepository(ctx, ShippingNotification);
        await repo.save([...new Set(channelIds.map(Number))].map(channelId => new ShippingNotification({ channelId, kind, title: title.slice(0, 200), body, communityShipmentId: shipmentId, readAt: null })));
    }

    /** Almacenes activos adscritos al envío comunitario, en orden estable. */
    private async attached(ctx: RequestContext): Promise<AttachedWorkshop[]> {
        const rows: Array<{ channelId: number; workshop: string }> = await this.connection.getRepository(ctx, CommunityShippingTurn).query(
            `SELECT "channelId", "businessName" AS workshop FROM seller_profile WHERE status = 'ACTIVE' AND "allowsCombinedShipping" ORDER BY "channelId"`);
        return rows.map(row => ({ channelId: String(row.channelId), workshop: row.workshop }));
    }

    /**
     * ECOMM-138: almacén que consolida el envío comunitario de un pedido. Rota entre los almacenes adscritos: ECOMM-150, el
     * primero en orden estable que aún no tuvo turno en el ciclo (antes, al azar), así se sabe quién va después; cuando
     * todos lo tuvieron, empieza otro. El turno de un
     * pedido se guarda una vez; si su envío se recalcula, se reutiliza. Sin almacenes adscritos, consolida `fallback`.
     */
    async assignTurn(ctx: RequestContext, aggregateOrderId: ID, fallback: AttachedWorkshop): Promise<AttachedWorkshop> {
        const repo = this.connection.getRepository(ctx, CommunityShippingTurn);
        await repo.query('SELECT pg_advisory_xact_lock($1)', [TURN_LOCK]);
        const attached = await this.attached(ctx);
        const existing = await repo.findOne({ where: { aggregateOrderId: Number(aggregateOrderId) } });
        if (existing) {
            const rows: Array<{ workshop: string }> = await repo.query(`SELECT "businessName" AS workshop FROM seller_profile WHERE "channelId" = $1`, [existing.channelId]);
            return { channelId: String(existing.channelId), workshop: rows[0]?.workshop ?? 'Taller de turno' };
        }
        if (!attached.length) return fallback;
        const last: Array<{ round: number | null }> = await repo.query(`SELECT max(round) AS round FROM community_shipping_turn`);
        let round = Number(last[0]?.round ?? 0) || 1;
        const served = new Set((await repo.find({ where: { round }, select: { channelId: true } })).map(turn => String(turn.channelId)));
        const next = nextInRotation(attached, served)!;
        if (next.newRound) round += 1;
        const chosen = next.member;
        await repo.save(new CommunityShippingTurn({ round, channelId: Number(chosen.channelId), aggregateOrderId: Number(aggregateOrderId) }));
        return chosen;
    }

    /** Estado de la rotación: ciclo actual y quiénes ya consolidaron en él. */
    async rotation(ctx: RequestContext) {
        const repo = this.connection.getRepository(ctx, CommunityShippingTurn);
        const last: Array<{ round: number | null }> = await repo.query(`SELECT max(round) AS round FROM community_shipping_turn`);
        const round = Number(last[0]?.round ?? 0) || 1;
        const turns = await repo.find({ where: { round }, order: { createdAt: 'ASC' } });
        const attached = await this.attached(ctx);
        const members = attached.map(item => {
            const turn = turns.find(entry => String(entry.channelId) === item.channelId);
            return { ...item, servedThisRound: Boolean(turn), lastTurnAt: turn?.createdAt ?? null, isCurrentChannel: item.channelId === String(ctx.channelId) };
        });
        // ECOMM-150: a quién le toca el siguiente envío comunitario.
        const next = nextInRotation(members, new Set(members.filter(item => item.servedThisRound).map(item => item.channelId)));
        return { round, members, next: next ? { ...next.member, servedThisRound: false } : null };
    }

    /**
     * ECOMM-160: nombre y WhatsApp de contacto (el de sus redes o su teléfono) de los talleres indicados, para que el
     * comprador hable con el taller de turno del envío comunitario.
     */
    async contacts(ctx: RequestContext, channelIds: Array<string | number>): Promise<Map<string, { channelId: string; workshop: string; whatsapp: string | null }>> {
        const ids = [...new Set(channelIds.map(Number).filter(Number.isFinite))];
        if (!ids.length) return new Map();
        const profiles = await this.connection.getRepository(ctx, SellerProfile).find({ where: { channel: { id: In(ids) } }, relations: { channel: true } });
        return new Map(profiles.map(profile => [String(profile.channel.id), { channelId: String(profile.channel.id), workshop: profile.businessName, whatsapp: whatsappNumber(profile.socialLinks?.whatsapp, profile.contactPhone) }]));
    }

    /**
     * ECOMM-160: taller al que le toca el siguiente envío comunitario, con su WhatsApp. Es una vista previa para el
     * comprador: el turno se asigna al reservar y puede cambiar si otro pedido reserva antes.
     */
    async upcomingTurn(ctx: RequestContext) {
        const { next } = await this.rotation(ctx);
        if (!next) return null;
        return (await this.contacts(ctx, [next.channelId])).get(next.channelId) ?? { channelId: next.channelId, workshop: next.workshop, whatsapp: null };
    }

    /** Registra el envío comunitario de un pedido recién dividido y avisa a cada taller. */
    async create(ctx: RequestContext, input: {
        aggregateOrderId: ID; orderCode: string; consolidatorChannelId: string; carrier: { name: string; phone: string; trackingUrl: string };
        destination: string; totalWeightKg: number; cost: number; participants: CommunityParticipant[];
    }) {
        const repo = this.connection.getRepository(ctx, CommunityShipment);
        const existing = await repo.findOne({ where: { aggregateOrderId: Number(input.aggregateOrderId) } });
        if (existing) return existing;
        const shipment = await repo.save(new CommunityShipment({
            aggregateOrderId: Number(input.aggregateOrderId), orderCode: input.orderCode, consolidatorChannelId: Number(input.consolidatorChannelId),
            carrierName: input.carrier.name, carrierPhone: input.carrier.phone, trackingUrl: input.carrier.trackingUrl, destination: input.destination.slice(0, 200),
            totalWeightKg: input.totalWeightKg, cost: input.cost, status: 'PENDING', trackingCode: '', participants: input.participants,
        }));
        const consolidator = input.participants.find(participant => participant.channelId === input.consolidatorChannelId)?.workshop ?? '';
        const senders = input.participants.filter(item => item.channelId !== input.consolidatorChannelId && item.weightKg > 0);
        for (const participant of input.participants) {
            const own = participant.channelId === input.consolidatorChannelId;
            // ECOMM-193: el aviso dice qué hacer en «Pagos y despacho», como el flujo de ECOMM-190.
            await this.notify(ctx, [participant.channelId], 'COMMUNITY_SHIPMENT', own ? `Te toca consolidar el envío comunitario del pedido ${input.orderCode}` : `Envío comunitario del pedido ${input.orderCode}`, [
                own
                    ? `Es tu turno en la rotación del envío comunitario: recibe los pares de ${senders.map(item => item.workshop).join(', ')} y despacha un solo paquete con ${input.carrier.name} a ${input.destination}. En Pagos y despacho → Envío comunitario adjunta la guía de remisión, la guía de envío y tu factura del envío.${participant.weightKg > 0 ? ' Marca tus propios pares como listos en la pestaña Despacho.' : ''}`
                    : `Entrega tus ${kilograms(participant.weightKg)} kg de pares y tu parte del envío a ${consolidator}, que tiene el turno y despacha un solo paquete con ${input.carrier.name} a ${input.destination}. Con el pago confirmado, alista tus pares, adjunta tu factura electrónica y registra la entrega en Pagos y despacho.`,
                // ECOMM-160: la parte es igual para cada taller del grupo; lo cobrado sale del envío del pedido tras descuentos.
                `Costo total ${money(input.cost)} (${kilograms(input.totalWeightKg)} kg)${participant.weightKg > 0 ? `; tu parte (en partes iguales con los demás talleres): ${money(participant.share)}` : ''}. Lo cobrado en cada pedido puede variar con promociones de envío. El comprador aún debe completar el pago a cada taller.`,
            ].join(' '), Number(shipment.id));
        }
        return shipment;
    }

    /** El pedido se canceló (por ejemplo, venció la reserva): el envío comunitario no se hace. */
    async cancelForOrder(ctx: RequestContext, aggregateOrderId: ID) {
        const repo = this.connection.getRepository(ctx, CommunityShipment);
        const shipment = await repo.findOne({ where: { aggregateOrderId: Number(aggregateOrderId) } });
        if (!shipment || shipment.status !== 'PENDING') return;
        shipment.status = 'CANCELLED';
        await repo.save(shipment);
        await this.notify(ctx, shipment.participants.map(item => item.channelId), 'COMMUNITY_STATUS', `Envío comunitario del pedido ${shipment.orderCode} cancelado`,
            'El pedido se canceló, así que no hay que reunir ni despachar los pares.', Number(shipment.id));
    }

    // ----- Dashboard del almacén -----

    /** Con `lock`, bloquea la fila hasta el fin de la transacción: dos talleres pueden escribir a la vez. */
    private async owned(ctx: RequestContext, id: ID, lock = false) {
        const query = this.connection.getRepository(ctx, CommunityShipment).createQueryBuilder('shipment').where('shipment.id = :id', { id: Number(id) });
        if (lock) query.setLock('pessimistic_write');
        const shipment = await query.getOne();
        if (!shipment || !shipment.participants.some(item => item.channelId === String(ctx.channelId))) throw new ForbiddenError();
        return shipment;
    }

    async notifications(ctx: RequestContext) {
        return this.connection.getRepository(ctx, ShippingNotification).find({ where: { channelId: Number(ctx.channelId) }, order: { createdAt: 'DESC' }, take: 100 });
    }

    unreadCount(ctx: RequestContext) {
        return this.connection.getRepository(ctx, ShippingNotification).count({ where: { channelId: Number(ctx.channelId), readAt: IsNull() } });
    }

    async markRead(ctx: RequestContext, ids: ID[] | null) {
        const repo = this.connection.getRepository(ctx, ShippingNotification);
        const where = { channelId: Number(ctx.channelId), readAt: IsNull(), ...(ids?.length ? { id: In(ids.map(Number)) } : {}) };
        await repo.update(where, { readAt: new Date() });
        return this.unreadCount(ctx);
    }

    async shipments(ctx: RequestContext) {
        const rows = await this.connection.getRepository(ctx, CommunityShipment).createQueryBuilder('shipment')
            .where(`shipment.participants @> CAST(:me AS jsonb)`, { me: JSON.stringify([{ channelId: String(ctx.channelId) }]) })
            .orderBy('shipment.createdAt', 'DESC').take(100).getMany();
        return rows.map(row => this.present(ctx, row));
    }

    async shipment(ctx: RequestContext, id: ID) {
        const shipment = await this.owned(ctx, id);
        const messages = await this.connection.getRepository(ctx, CommunityShipmentMessage).find({ where: { shipmentId: Number(shipment.id) }, order: { createdAt: 'ASC' } });
        const orders = await this.participantOrders(ctx, shipment);
        return {
            ...this.present(ctx, shipment),
            participants: shipment.participants.map(item => ({ ...item, orderState: participantOrderState(orders.get(String(item.channelId))?.state) })),
            ownOrderId: orders.get(String(ctx.channelId))?.id ?? null,
            messages,
        };
    }

    /**
     * ECOMM-193: pedido de cada taller participante en el envío, por el canal de sus líneas. Lee pedidos de otros canales
     * del mismo pedido del comprador: solo lo llama `shipment`, después de `owned` (el almacén activo participa).
     */
    private async participantOrders(ctx: RequestContext, shipment: CommunityShipment): Promise<Map<string, { id: string; state: string }>> {
        const rows: Array<{ id: number; state: string; channelId: string }> = await this.connection.getRepository(ctx, CommunityShipment).query(`
            SELECT o.id, o.state, line."sellerChannelId"::text AS "channelId" FROM "order" o
              JOIN LATERAL (SELECT l."sellerChannelId" FROM order_line l WHERE l."orderId" = o.id AND l."sellerChannelId" IS NOT NULL LIMIT 1) line ON true
             WHERE o."aggregateOrderId" = $1 AND line."sellerChannelId"::text = ANY($2::text[])`,
            [shipment.aggregateOrderId, shipment.participants.map(item => String(item.channelId))]);
        return new Map(rows.map(row => [String(row.channelId), { id: String(row.id), state: row.state }]));
    }

    private present(ctx: RequestContext, shipment: CommunityShipment) {
        return { ...shipment, isConsolidator: String(shipment.consolidatorChannelId) === String(ctx.channelId) };
    }

    private workshopOf(ctx: RequestContext, shipment: CommunityShipment) {
        return shipment.participants.find(item => item.channelId === String(ctx.channelId))?.workshop ?? 'Un taller';
    }

    async sendMessage(ctx: RequestContext, id: ID, body: string) {
        const shipment = await this.owned(ctx, id);
        // Revisión de la MR: el servidor aplica lo que muestra la pantalla; un envío cancelado ya no recibe mensajes.
        if (shipment.status === 'CANCELLED') throw new UserInputError('Este envío fue cancelado.');
        const message = text(body, 2000);
        if (!message) throw new UserInputError('Escribe un mensaje.');
        const workshop = this.workshopOf(ctx, shipment);
        await this.connection.getRepository(ctx, CommunityShipmentMessage).save(new CommunityShipmentMessage({ shipmentId: Number(shipment.id), channelId: Number(ctx.channelId), author: workshop, body: message }));
        await this.notify(ctx, shipment.participants.map(item => item.channelId).filter(channelId => channelId !== String(ctx.channelId)), 'COMMUNITY_MESSAGE',
            `${workshop} escribió sobre el envío del pedido ${shipment.orderCode}`, message.slice(0, 500), Number(shipment.id));
        return this.shipment(ctx, id);
    }

    /**
     * ECOMM-190: envío comunitario vigente (no cancelado) del pedido de un taller, por el pedido del comprador que lo
     * agrupa. Lo usa «Pagos y despacho» para bloquear el despacho por separado y registrar la entrega al turno.
     */
    async forSellerOrder(ctx: RequestContext, orderId: ID): Promise<CommunityShipment | null> {
        return (await this.forSellerOrders(ctx, [orderId])).get(String(orderId)) ?? null;
    }

    /** ECOMM-190: lo mismo para varios pedidos de taller (la lista de «Pagos y despacho»), en una consulta. */
    async forSellerOrders(ctx: RequestContext, orderIds: ID[]): Promise<Map<string, CommunityShipment>> {
        const ids = [...new Set(orderIds.map(Number).filter(Number.isFinite))];
        if (!ids.length) return new Map();
        const rows: Array<{ orderId: number; shipmentId: number }> = await this.connection.getRepository(ctx, CommunityShipment).query(
            // ECOMM-190: solo los pedidos de los talleres participantes. En un envío mixto (ECOMM-156), el taller que envía
            // aparte comparte el pedido del comprador, pero no va en el envío comunitario.
            `SELECT child.id AS "orderId", shipment.id AS "shipmentId" FROM "order" child
               JOIN community_shipment shipment ON shipment."aggregateOrderId" = child."aggregateOrderId" AND shipment.status <> 'CANCELLED'
              WHERE child.id = ANY($1::int[])
                AND EXISTS (SELECT 1 FROM order_line l WHERE l."orderId" = child.id
                              AND shipment.participants @> jsonb_build_array(jsonb_build_object('channelId', l."sellerChannelId"::text)))`, [ids]);
        if (!rows.length) return new Map();
        const shipments = await this.connection.getRepository(ctx, CommunityShipment).find({ where: { id: In(rows.map(row => row.shipmentId)) } });
        return new Map(rows.flatMap(row => {
            const shipment = shipments.find(item => Number(item.id) === Number(row.shipmentId));
            return shipment ? [[String(row.orderId), shipment] as const] : [];
        }));
    }

    /** ECOMM-190: nombre del almacén de turno, aunque no tenga pares en el pedido. */
    async consolidatorName(ctx: RequestContext, shipment: CommunityShipment) {
        const own = shipment.participants.find(item => item.channelId === String(shipment.consolidatorChannelId))?.workshop;
        if (own) return own;
        return (await this.contacts(ctx, [shipment.consolidatorChannelId])).get(String(shipment.consolidatorChannelId))?.workshop ?? 'el almacén de turno';
    }

    /** ECOMM-190: envíos que consolida el almacén activo, pendientes primero y después los despachados recientes. */
    async consolidating(ctx: RequestContext) {
        return this.connection.getRepository(ctx, CommunityShipment).createQueryBuilder('shipment')
            .where('shipment.consolidatorChannelId = :channel AND shipment.status <> :cancelled', { channel: Number(ctx.channelId), cancelled: 'CANCELLED' })
            .orderBy(`CASE WHEN shipment.status = 'PENDING' THEN 0 ELSE 1 END`, 'ASC').addOrderBy('shipment.createdAt', 'DESC').take(50).getMany();
    }

    /** ECOMM-190: envío que consolida el almacén activo, bloqueado hasta el fin de la transacción. */
    async lockConsolidated(ctx: RequestContext, id: ID) {
        const shipment = await this.owned(ctx, id, true);
        if (String(shipment.consolidatorChannelId) !== String(ctx.channelId)) throw new ForbiddenError();
        return shipment;
    }

    /**
     * ECOMM-190: «Pagos y despacho» registra (o deshace) que el taller entregó sus pares al almacén de turno. Quien llama
     * ya comprobó el pedido del taller; aquí solo se marca y se avisa al almacén de turno.
     */
    async recordHandover(ctx: RequestContext, shipmentId: ID, channelId: ID, handedOver: boolean) {
        const repo = this.connection.getRepository(ctx, CommunityShipment);
        const shipment = await repo.createQueryBuilder('shipment').where('shipment.id = :id', { id: Number(shipmentId) }).setLock('pessimistic_write').getOne();
        if (!shipment) throw new ForbiddenError();
        if (shipment.status !== 'PENDING') throw new UserInputError('Este envío comunitario ya no está pendiente.');
        const participant = shipment.participants.find(item => item.channelId === String(channelId));
        if (!participant) throw new ForbiddenError();
        shipment.participants = shipment.participants.map(item => item.channelId === String(channelId) ? { ...item, handedOver } : item);
        await repo.save(shipment);
        if (String(shipment.consolidatorChannelId) !== String(channelId)) {
            await this.notify(ctx, [shipment.consolidatorChannelId], 'COMMUNITY_STATUS',
                `${participant.workshop} ${handedOver ? 'te entregó' : 'deshizo la entrega de'} sus pares del pedido ${shipment.orderCode}`,
                handedOver ? 'Su factura electrónica está adjunta. Revísalo en Pagos y despacho → Envío comunitario.' : 'Vuelve a quedar pendiente de entrega.', Number(shipment.id));
        }
        return shipment;
    }

    /** ECOMM-190: el almacén de turno despachó los pedidos del envío; se guarda la guía y se avisa a los demás talleres. */
    async recordDispatched(ctx: RequestContext, shipment: CommunityShipment, trackingCode: string, workshops: string[]) {
        Object.assign(shipment, { status: 'SHIPPED', trackingCode });
        await this.connection.getRepository(ctx, CommunityShipment).save(shipment);
        await this.notify(ctx, shipment.participants.map(item => item.channelId).filter(channelId => channelId !== String(ctx.channelId)), 'COMMUNITY_STATUS',
            `Envío comunitario del pedido ${shipment.orderCode} despachado`, `${shipment.carrierName}, guía ${trackingCode}. Pedidos despachados: ${workshops.join(', ')}.`, Number(shipment.id));
    }
}
