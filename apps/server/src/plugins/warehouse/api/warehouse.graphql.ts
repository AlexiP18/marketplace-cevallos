import gql from 'graphql-tag';

export const warehouseAdminApi = gql`
    type WarehouseShelf { id: ID! code: String! description: String! active: Boolean! stockLocationId: ID! pairs: Int! }
    type WarehouseStock { variantId: ID! sku: String! variantName: String! shelfId: ID! shelfCode: String! onHand: Int! allocated: Int! available: Int! }
    type WarehouseUnlocatedStock { variantId: ID! sourceLocationId: ID! sku: String! sourceName: String! onHand: Int! allocated: Int! }
    type WarehouseReceipt { variantId: ID! shelfCode: String! onHand: Int! }
    type WarehousePickShelf { shelfId: ID! code: String! quantity: Int! scanned: Int! }
    type WarehousePickLine { id: ID! variantId: ID! sku: String! "ECOMM-145" productName: String! productCode: String! variantName: String! quantity: Int! scanned: Int! unlocated: Int! shelves: [WarehousePickShelf!]! "Foto del calzado (ECOMM-169): la de la variante o, si no tiene, la del producto." featuredAsset: Asset "ECOMM-180" attributes: WarehousePickAttributes! }
    "ECOMM-180: atributos del par para encontrarlo en la percha; vacíos si la variante no tiene esa opción."
    type WarehousePickAttributes { talla: String! color: String! capellada: String! suela: String! }
    "ECOMM-149: cliente del pedido en Alistamiento: nombre, ciudad y provincia de envío, y teléfono."
    type WarehousePickCustomer { name: String! city: String! phone: String! }
    type WarehousePickOrder { id: ID! code: String! state: String! placedAt: DateTime! customer: WarehousePickCustomer! lines: [WarehousePickLine!]! }
    type WarehouseScanResult { id: ID! scanned: Int! expected: Int! shelfCode: String! }
    type WarehouseKardexEntry {
        id: ID! createdAt: DateTime! type: String! quantity: Int! sku: String! modelCode: String variantId: ID!
        orderLineId: ID locationCode: String! actorUserId: ID actorName: String operation: String reason: String
        onHandAfter: Int! allocatedAfter: Int!
    }
    type WarehouseScanLookup { variantId: ID! sku: String! variantName: String! source: String! }
    type WarehouseKardex { totalItems: Int! items: [WarehouseKardexEntry!]! }
    type WarehouseKardexActor { id: ID! name: String! }
    type WarehouseDispatchDocument { id: ID! createdAt: DateTime! kind: String! fileName: String! mimeType: String! size: Int! }
    type WarehouseDispatchCarrier { id: ID! name: String! kind: String! trackingUrl: String! }
    type WarehouseDispatchShipping { weightKg: Float! carrierId: ID carrier: String price: Int community: Boolean! consolidator: String }
    "ECOMM-190: envío comunitario del pedido: almacén de turno y si este almacén ya le entregó los pares."
    type WarehouseDispatchCommunity { shipmentId: ID! status: String! consolidator: String! isConsolidator: Boolean! handedOver: Boolean! }
    "ECOMM-141: datos para despachar un pedido: lo elegido por el comprador, los transportistas del almacén y los documentos."
    type WarehouseDispatchDetails { shipping: WarehouseDispatchShipping community: WarehouseDispatchCommunity packageValue: Int! carriers: [WarehouseDispatchCarrier!]! documents: [WarehouseDispatchDocument!]! }
    "ECOMM-190: pedido de un taller en el envío comunitario. status: CANCELLED, AWAITING_PAYMENT, PICKING, NO_INVOICE, READY_TO_HAND_OVER, HANDED_OVER o SHIPPED."
    type WarehouseCommunityOrder { orderId: ID! code: String! channelId: ID! workshop: String! state: String! pairs: Int! scanned: Int! invoice: Boolean! handedOver: Boolean! status: String! own: Boolean! }
    "ECOMM-190: envío comunitario que consolida el almacén activo. blocker: lo que falta para despacharlo."
    type WarehouseCommunityShipment {
        id: ID! orderCode: String! createdAt: DateTime! status: String! trackingCode: String! carrierName: String! carrierPhone: String! destination: String!
        totalWeightKg: Float! cost: Int! orders: [WarehouseCommunityOrder!]! documents: [WarehouseDispatchDocument!]! blocker: String
    }
    "Importes en centavos y peso en kg."
    input WarehouseDispatchInput { carrierId: ID shippingCost: Int packageValue: Int weightKg: Float sendToCustomer: Boolean }
    input CreateWarehouseShelfInput { code: String! description: String sourceLocationId: ID }
    input WarehouseStockInput { variantId: ID! shelfId: ID! quantity: Int! reason: String }
    input WarehousePlacementInput { variantId: ID! sourceLocationId: ID! shelfId: ID! quantity: Int! }
    input WarehouseMoveInput { variantId: ID! fromShelfId: ID! toShelfId: ID! quantity: Int! reason: String! }
    input WarehouseScanInput { orderLineId: ID! shelfId: ID! code: String! }
    input WarehouseKardexFilter { from: String to: String type: String sku: String userId: ID skip: Int take: Int }
    "ECOMM-158: trabajo pendiente del almacén activo: comprobantes por revisar, pedidos pagados por alistar y alistados por despachar."
    type WarehousePendingWork { toReview: Int! toPick: Int! toDispatch: Int! }
    extend type Query {
        warehousePendingWork: WarehousePendingWork!
        warehouseDispatchOrders: [JSON!]!
        warehousePaymentProof(orderId: ID!): String!
        "Comprobantes de clientes del almacén activo pendientes de revisión."
        warehousePendingProofCount: Int!
        warehouseDispatchDetails(orderId: ID!): WarehouseDispatchDetails!
        "ECOMM-190: envíos comunitarios que consolida el almacén activo."
        warehouseCommunityDispatch: [WarehouseCommunityShipment!]!
        "Archivo de un documento del despacho, como data URL."
        warehouseDispatchDocument(id: ID!): String!
        warehouseShelves: [WarehouseShelf!]!
        warehouseInventory(search: String): [WarehouseStock!]!
        "Variante del almacén activo para un QR individual SBX1 o un código de barras con el SKU (solo lectura)."
        warehouseScanLookup(code: String!): WarehouseScanLookup!
        warehouseUnlocatedStock: [WarehouseUnlocatedStock!]!
        warehousePickOrders: [WarehousePickOrder!]!
        warehouseKardex(filter: WarehouseKardexFilter): WarehouseKardex!
        warehouseKardexActors: [WarehouseKardexActor!]!
    }
    extend type Mutation {
        saveWarehousePaymentProof(orderId: ID!, reference: String!, institution: String!, amount: Int!, file: String!): Boolean!
        "Aprueba o rechaza el comprobante. Al rechazar se cancela el pedido y se liberan los pares; con keepReservation (ECOMM-164) solo se rechaza el comprobante y la reserva sigue vigente para que el comprador envíe otro."
        reviewWarehousePayment(orderId: ID!, approve: Boolean!, reason: String, keepReservation: Boolean): Boolean!
        dispatchWarehouseOrder(orderId: ID!, carrier: String!, trackingCode: String!, details: WarehouseDispatchInput): Boolean!
        "Guía de remisión o guía de envío (PDF, PNG o JPG), o factura electrónica (PDF o XML), como data URL de hasta 1 MB."
        addWarehouseDispatchDocument(orderId: ID!, kind: String!, fileName: String!, file: String!): WarehouseDispatchDocument!
        removeWarehouseDispatchDocument(id: ID!): Boolean!
        "ECOMM-190: el taller entrega (o deshace la entrega de) sus pares al almacén de turno; exige pago, alistamiento y su factura."
        handOverWarehouseCommunityOrder(orderId: ID!, handedOver: Boolean!): Boolean!
        "ECOMM-190: guía de remisión, guía de envío o factura del almacén de turno para el envío comunitario."
        addWarehouseCommunityDocument(shipmentId: ID!, kind: String!, fileName: String!, file: String!): WarehouseDispatchDocument!
        "ECOMM-190: el almacén de turno despacha a la vez los pedidos de los talleres del envío comunitario."
        dispatchWarehouseCommunityShipment(shipmentId: ID!, trackingCode: String!, sendToCustomer: Boolean): Boolean!
        "Envía al comprador, por correo, los datos del despacho y sus documentos."
        sendWarehouseDispatchDocuments(orderId: ID!): Boolean!
        createWarehouseShelf(input: CreateWarehouseShelfInput!): WarehouseShelf!
        receiveWarehouseStock(input: WarehouseStockInput!): WarehouseReceipt!
        placeWarehouseStock(input: WarehousePlacementInput!): WarehouseReceipt!
        moveWarehouseStock(input: WarehouseMoveInput!): WarehouseReceipt!
        adjustWarehouseStock(input: WarehouseStockInput!): WarehouseReceipt!
        scanWarehousePair(input: WarehouseScanInput!): WarehouseScanResult!
    }
`;
