import { json } from "express";
import { PermissionDefinition, PluginCommonModule, VendurePlugin } from '@vendure/core';
import { WarehouseResolver } from './api/warehouse.resolver';
import { warehouseAdminApi } from './api/warehouse.graphql';
import { WarehouseShelf } from './entities/warehouse-shelf.entity';
import { WarehouseMovementNote } from './entities/warehouse-movement-note.entity';
import { WarehousePickScan } from './entities/warehouse-pick-scan.entity';
import { WarehouseStockSubscriber } from './services/warehouse-stock.subscriber';
import { WarehouseService } from './services/warehouse.service';
import { CommunityDispatchService } from './services/community-dispatch.service';
import { WarehouseOrderOperation } from './entities/warehouse-order-operation.entity';
import { LabelingPlugin } from '../labeling/labeling.plugin';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { ShippingPlugin } from '../shipping/shipping.plugin';
import { WarehouseDispatchDocument } from './entities/warehouse-dispatch-document.entity';
import { APP_GUARD } from '@nestjs/core';
import { WarehouseManualPaymentGuard } from './api/warehouse-manual-payment.guard';
import { WarehouseReservation } from './services/warehouse-reservation';
import { WarehousePair } from './entities/warehouse-pair.entity';
import { WarehousePairEvent } from './entities/warehouse-pair-event.entity';
import { WarehouseReceipt } from './entities/warehouse-receipt.entity';
import { WarehouseReceptionArea } from './entities/warehouse-reception-area.entity';
import { WarehousePairService } from './services/warehouse-pair.service';
import { WarehouseCount } from './entities/warehouse-count.entity';
import { WarehouseCountScan } from './entities/warehouse-count-scan.entity';
import { WarehouseControlService } from './services/warehouse-control.service';
import { WarehouseRelabelService } from './services/warehouse-relabel.service';
import { WarehouseProductInfoService } from './services/warehouse-product-info.service';
import { WarehouseReceptionService } from './services/warehouse-reception.service';
import { WarehouseReceptionResolver } from './api/warehouse-reception.resolver';
import { WarehouseMoveService } from './services/warehouse-move.service';
import { WarehouseMoveResolver } from './api/warehouse-move.resolver';
import { WarehouseControlResolver } from './api/warehouse-control.resolver';
import { warehouseOrderProcess } from './warehouse-order-process';

@VendurePlugin({
    imports: [PluginCommonModule, LabelingPlugin, MultivendorPlugin, ShippingPlugin],
    entities: [WarehouseShelf, WarehouseMovementNote, WarehousePickScan, WarehouseOrderOperation, WarehouseDispatchDocument, WarehousePair, WarehousePairEvent, WarehouseReceipt, WarehouseReceptionArea, WarehouseCount, WarehouseCountScan],
    providers: [WarehouseService, WarehousePairService, WarehouseControlService, WarehouseRelabelService, WarehouseProductInfoService, WarehouseReceptionService, WarehouseMoveService, CommunityDispatchService, WarehouseStockSubscriber, { provide: APP_GUARD, useClass: WarehouseManualPaymentGuard }, WarehouseReservation],
    exports: [WarehouseReservation, WarehouseService, WarehouseProductInfoService],
    adminApiExtensions: { schema: warehouseAdminApi, resolvers: [WarehouseResolver, WarehouseControlResolver, WarehouseReceptionResolver, WarehouseMoveResolver] },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
    configuration: config => {
        // A 512 KB receipt needs up to 700 KB as base64 inside GraphQL JSON. ECOMM-141: the Admin API also takes dispatch
        // documents of up to 1 MB (about 1.4 MB as base64); the public Shop API keeps 1 MB.
        const limits: Array<[string, string]> = [[config.apiOptions.shopApiPath || 'shop-api', '1mb'], [config.apiOptions.adminApiPath || 'admin-api', '2mb']];
        config.apiOptions.middleware = [...(config.apiOptions.middleware || []), ...limits.map(([route, limit]) => ({route: '/' + route, beforeListen: true, handler: json({limit})}))];
        // ECOMM-200: libera los escaneos de alistamiento de un pedido cancelado.
        config.orderOptions.process = [...(config.orderOptions.process ?? []), warehouseOrderProcess];
        config.authOptions.customPermissions.push(new PermissionDefinition({ name: 'ManageWarehouseDispatch', description: 'Validar pagos y despachar pedidos del almacén' }));
        return config;
    },
})
export class WarehousePlugin {}
