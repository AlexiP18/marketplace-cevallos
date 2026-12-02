import { Injectable } from '@nestjs/common';
import { ID, Order, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { PROFILE_LOCKED_MESSAGE, PURCHASE_IN_PROGRESS_STATES, cancelledWorkshops, effectiveOrderState } from './order-lifecycle';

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
     */
    async inProgressOrderCode(ctx: RequestContext, userId: ID | undefined): Promise<string | null> {
        if (!userId) return null;
        const [row] = await this.connection.getRepository(ctx, Order).query(
            `SELECT COALESCE(parent.code, o.code) AS code FROM "order" o
             JOIN customer c ON c.id = o."customerId"
             LEFT JOIN "order" parent ON parent.id = o."aggregateOrderId"
             WHERE c."userId" = $1 AND c."deletedAt" IS NULL AND (
                (o.type <> 'Aggregate' AND o.state = ANY($2))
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
