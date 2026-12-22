import { Injectable } from '@nestjs/common';
import { ID, Order, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { PROFILE_LOCKED_MESSAGE, PURCHASE_IN_PROGRESS_STATES, cancelledWorkshops, effectiveOrderState, orderOutcome, type OrderOutcomeRow } from './order-lifecycle';

type OrderIndexRow = OrderOutcomeRow & { id: number; code: string; number: number; channelId: number | null; workshop: string | null; workshopOrderCode: string; pairs: number };

/** Un carrito todavía no es una compra: no lleva número de orden. */
const OPEN_CART_STATES = ['Created', 'Draft', 'AddingItems'];

/**
 * ECOMM-170 y ECOMM-172: estado de las compras del cliente. Lee los pedidos por taller, que son los que avanzan; el
 * pedido principal de una compra con varios talleres se queda en «ArrangingPayment».
 */
@Injectable()
export class PurchaseStateService {
    constructor(private connection: TransactionalConnection) {}

    /**
     * Código del pedido que mantiene una compra en proceso: un carrito reservado que espera el pago o el pedido de un
     * taller con el pago pendiente, en revisión o aprobado y todavía sin despachar. `null` si no hay ninguno.
     *
     * ECOMM-247: en una compra de varios talleres con uno cancelado, los que ya cobraron no la mantienen en proceso; sí los
     * que esperan el pago o lo revisan.
     */
    async inProgressOrderCode(ctx: RequestContext, userId: ID | undefined): Promise<string | null> {
        if (!userId) return null;
        const [row] = await this.connection.getRepository(ctx, Order).query(
            `SELECT COALESCE(parent.code, o.code) AS code FROM "order" o
             JOIN customer c ON c.id = o."customerId"
             LEFT JOIN "order" parent ON parent.id = o."aggregateOrderId"
             WHERE c."userId" = $1 AND c."deletedAt" IS NULL AND (
                (o.type <> 'Aggregate' AND o.state = ANY($2) AND NOT (
                    o.state = 'PaymentSettled' AND EXISTS (SELECT 1 FROM "order" s WHERE s."aggregateOrderId" = o."aggregateOrderId" AND s.state = 'Cancelled')))
                OR (o.type = 'Aggregate' AND o.active AND o.state = 'ArrangingPayment')
             )
             ORDER BY o.id DESC LIMIT 1`,
            [userId, PURCHASE_IN_PROGRESS_STATES],
        );
        return row?.code ?? null;
    }

    /** El cliente no cambia sus datos personales con una compra en proceso: el taller los usa para verificar el pago y despachar. */
    async assertProfileEditable(ctx: RequestContext) {
        if (await this.inProgressOrderCode(ctx, ctx.activeUserId)) throw new UserInputError(PROFILE_LOCKED_MESSAGE);
    }

    /** ECOMM-172: estado del pedido según sus talleres, y cuántos talleres se cancelaron. */
    async effectiveState(ctx: RequestContext, order: Pick<Order, 'id' | 'state'>) {
        const children = await this.childStates(ctx, order.id);
        return { state: effectiveOrderState(order.state, children), ...cancelledWorkshops(children) };
    }

    /**
     * ECOMM-247: compras del cliente con sesión, de la más reciente a la más antigua, con su número de orden (la primera es
     * la 1) y sus talleres. El número sigue el orden en que se reservaron, que no cambia: `orderPlacedAt` queda vacío en una
     * compra que se canceló antes de cerrarse. Las cantidades salen del pedido principal, que las conserva cuando se cancela
     * el del taller.
     *
     * Consulta de reporte entre dominios (RNF-08): lee `seller_profile` y `warehouse_order_operation` sin escribirlos.
     */
    async orderIndex(ctx: RequestContext) {
        if (!ctx.activeUserId) return [];
        const rows: OrderIndexRow[] = await this.connection.getRepository(ctx, Order).query(
            `WITH mine AS (
                SELECT o.id, o.code, o.state, (row_number() OVER (ORDER BY COALESCE(
                           (SELECT min(r."createdAt") FROM marketplace_reservation r WHERE r."aggregateOrderId" = o.id), o."orderPlacedAt", o."createdAt"), o.id))::int AS number
                  FROM "order" o JOIN customer c ON c.id = o."customerId"
                 WHERE c."userId" = $1 AND c."deletedAt" IS NULL AND o.type <> 'Seller' AND NOT (o.state = ANY($3::text[]))
                   AND EXISTS (SELECT 1 FROM order_channels_channel oc WHERE oc."orderId" = o.id AND oc."channelId" = $2)
             ), parts AS (
                SELECT l."orderId" AS id, l."sellerChannelId" AS "channelId", sum(l.quantity)::int AS pairs, min(l.id) AS line
                  FROM order_line l JOIN mine ON mine.id = l."orderId" GROUP BY 1, 2
             )
             SELECT m.id, m.code, m.number, p."channelId", COALESCE(p.pairs, 0) AS pairs, sp."businessName" AS workshop,
                    COALESCE(child.code, m.code) AS "workshopOrderCode", COALESCE(child.state, m.state) AS state, op.details ->> 'status' AS proof,
                    h.reason AS "cancelReason", COALESCE(h.staff, false) AS "cancelledByStaff"
               FROM mine m
               LEFT JOIN parts p ON p.id = m.id
               LEFT JOIN seller_profile sp ON sp."channelId" = p."channelId"
               LEFT JOIN LATERAL (SELECT c.id, c.code, c.state FROM "order" c WHERE c."aggregateOrderId" = m.id
                    AND EXISTS (SELECT 1 FROM order_line cl WHERE cl."orderId" = c.id AND cl."sellerChannelId" = p."channelId") ORDER BY c.id LIMIT 1) child ON true
               LEFT JOIN LATERAL (SELECT details FROM warehouse_order_operation w WHERE w."orderId" = COALESCE(child.id, m.id) LIMIT 1) op ON true
               LEFT JOIN LATERAL (SELECT e.data::jsonb ->> 'reason' AS reason, e."administratorId" IS NOT NULL AS staff FROM history_entry e
                    WHERE e."orderId" = COALESCE(child.id, m.id) AND e.type = 'ORDER_CANCELLATION' ORDER BY e.id DESC LIMIT 1) h ON true
              ORDER BY m.number DESC, p.line`,
            [ctx.activeUserId, ctx.channelId, OPEN_CART_STATES]);
        const orders = new Map<number, { id: number; code: string; number: number; workshops: Array<{ orderCode: string; name: string; pairs: number; outcome: string }> }>();
        for (const row of rows) {
            const order = orders.get(row.id) ?? { id: row.id, code: row.code, number: row.number, workshops: [] };
            order.workshops.push({ orderCode: row.workshopOrderCode, name: row.workshop ?? '', pairs: Number(row.pairs), outcome: orderOutcome(row) });
            orders.set(row.id, order);
        }
        return [...orders.values()];
    }

    private batches = new WeakMap<object, { ids: number[]; result: Promise<Map<number, string[]>> }>();

    /**
     * ECOMM-175 (auditoría B5): «Mis pedidos» pide el estado de cada pedido de la página. Los pedidos de una misma
     * petición se juntan y sus talleres se leen en una sola consulta, en lugar de una por pedido.
     */
    private childStates(ctx: RequestContext, orderId: ID): Promise<string[]> {
        const key = (ctx.req as object | undefined) ?? ctx;
        let batch = this.batches.get(key);
        if (!batch) {
            const ids: number[] = [];
            const result = new Promise<void>(resolve => setImmediate(resolve)).then(async () => {
                this.batches.delete(key);
                const rows: Array<{ parent: number; state: string }> = await this.connection.getRepository(ctx, Order).query(
                    `SELECT "aggregateOrderId" AS parent, state FROM "order" WHERE "aggregateOrderId" = ANY($1::int[]) ORDER BY id`, [ids]);
                const states = new Map<number, string[]>();
                for (const row of rows) states.set(Number(row.parent), [...(states.get(Number(row.parent)) ?? []), row.state]);
                return states;
            });
            batch = { ids, result };
            this.batches.set(key, batch);
        }
        batch.ids.push(Number(orderId));
        return batch.result.then(states => states.get(Number(orderId)) ?? []);
    }
}
