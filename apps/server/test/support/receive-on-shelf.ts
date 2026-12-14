import type {RequestContext, TransactionalConnection} from '@vendure/core';
import type {WarehouseService} from '../../src/plugins/warehouse/services/warehouse.service';

/**
 * ECOMM-214: stock a la venta para una prueba, por el único camino que existe: el ingreso entra a recepción y cada caja se
 * ubica escaneándola. Devuelve el resultado del ingreso.
 */
export async function receiveOnShelf(connection: TransactionalConnection, warehouse: WarehouseService, ctx: RequestContext,
    input: {variantId: any; shelf: {code: string}; quantity: number; reason?: string; requestKey?: string}) {
    const {shelf, ...receipt} = input;
    const result = await connection.withTransaction(ctx, tx => warehouse.receive(tx, receipt));
    const codes: Array<{code: string}> = await connection.rawConnection.query(
        'SELECT c.code FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId" WHERE p."receiptId" = $1 ORDER BY p.id', [Number(result.receiptId)]);
    for (const {code} of codes) await connection.withTransaction(ctx, tx => warehouse.placePair(tx, {code, shelf: shelf.code}));
    return result;
}
