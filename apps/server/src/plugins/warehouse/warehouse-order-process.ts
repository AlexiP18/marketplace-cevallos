import { OrderProcess } from '@vendure/core';
import { WarehousePairService } from './services/warehouse-pair.service';

let pairs: WarehousePairService;

/**
 * ECOMM-200: al cancelarse un pedido ya alistado, sus escaneos se liberan en la misma transacción. Antes, el escaneo
 * quedaba guardado y ese QR no podía validar ningún otro pedido; ahora el par vuelve a su percha y el QR sirve de nuevo.
 */
export const warehouseOrderProcess: OrderProcess<string> = {
    init(injector) { pairs = injector.get(WarehousePairService); },
    async onTransitionEnd(_from, to, { ctx, order }) {
        if (to === 'Cancelled') await pairs.releaseOrder(ctx, order.id);
    },
};
