import { ID, Order, RequestContext, ShippingMethod, TransactionalConnection } from '@vendure/core';

/**
 * ECOMM-118: las pruebas de integración usan «Envío por taller». Guarda en el pedido una elección por taller con un
 * transportista de la lista base que llega a todas las zonas continentales, como lo haría el checkout.
 */
export async function marketplaceShippingMethod(connection: TransactionalConnection, ctx: RequestContext) {
    const method = await connection.getRepository(ctx, ShippingMethod).createQueryBuilder('s').where('s.code = :code AND s."deletedAt" IS NULL', { code: 'envio-por-taller' }).getOne();
    if (!method) throw new Error('Falta el método «Envío por taller» (migración ECOMM-118).');
    return method;
}

export async function chooseTestShipping(connection: TransactionalConnection, ctx: RequestContext, orderId: ID) {
    const [carrier] = await connection.getRepository(ctx, Order).query(`SELECT id FROM shipping_carrier WHERE "channelId" IS NULL AND rates @> '[{"zone":"NACIONAL"}]' ORDER BY position LIMIT 1`);
    const channels: Array<{ channel: number }> = await connection.getRepository(ctx, Order).query(`SELECT DISTINCT "sellerChannelId" AS channel FROM order_line WHERE "orderId" = $1`, [orderId]);
    const value = JSON.stringify({ community: false, choices: channels.map(row => ({ channelId: String(row.channel), carrierId: String(carrier.id) })) });
    await connection.getRepository(ctx, Order).update(orderId, { customFields: { marketplaceShipping: value } } as never);
}
