import gql from 'graphql-tag';

export const warehouseAdminApi = gql`
    type WarehouseShelf { id: ID! code: String! description: String! active: Boolean! stockLocationId: ID! pairs: Int! "ECOMM-200: contenido del QR de la etiqueta de la percha." scanCode: String! "ECOMM-205: niveles (el 1 es el de abajo) y columnas de cada nivel; vacío si ningún nivel tiene columnas." levels: Int! columnsPerLevel: [Int!]! }
    type WarehouseStock { variantId: ID! sku: String! variantName: String! shelfId: ID! shelfCode: String! onHand: Int! allocated: Int! available: Int! }
    type WarehouseUnlocatedStock { variantId: ID! sourceLocationId: ID! sku: String! sourceName: String! onHand: Int! allocated: Int! }
    "ECOMM-200: receiptId, labelBatchId y pairs solo en ingresos y serializaciones; repeated indica que la clave ya se había registrado y no se sumó stock."
    type WarehouseReceipt { variantId: ID! shelfCode: String! onHand: Int! receiptId: ID labelBatchId: String pairs: Int repeated: Boolean "ECOMM-221: orden de ingreso a la que pertenece." orderId: ID }
    "ECOMM-200: par ubicado o trasladado por escaneo. alreadyThere: ya estaba en esa percha y no se registró nada."
    type WarehousePairPlacement { code: String! variantId: ID! sku: String! shelfCode: String! "ECOMM-205: nivel y columna, como N2-C3." position: String! state: String! alreadyThere: Boolean! "ECOMM-212" product: WarehouseProductInfo }
    "ECOMM-200: existencias de una percha sin par serializado. pending negativo: hay más pares con QR que existencias."
    type WarehouseSerializationRow { shelfId: ID! shelfCode: String! variantId: ID! sku: String! variantName: String! onHand: Int! serialized: Int! pending: Int! "ECOMM-243: ficha del producto, para filtrar y agrupar las etiquetas por producto." product: WarehouseProductInfo }
    type WarehouseReceiptRecord { "ECOMM-212: pares anulados del ingreso y, si se unió con otros, su grupo." annulled: Int! "ECOMM-223: pares no anulados cuya etiqueta nunca se imprimió." unprinted: Int! groupId: ID groupName: String "ECOMM-221: número de la orden de ingreso." orderNumber: Int! product: WarehouseProductInfo id: ID! createdAt: DateTime! kind: String! variantId: ID! sku: String! quantity: Int! labelBatchId: String! reason: String! located: Int! "ECOMM-205: impresiones de sus etiquetas y la última." prints: Int! lastPrintedAt: DateTime lastPrintedBy: String }
    "ECOMM-212: ficha del calzado de una caja. colorCodes: tonos HEX de su color; la foto es la de la variante o la del producto."
    type WarehouseProductInfo { variantId: ID! sku: String! productId: ID! productName: String! productCode: String! variantName: String! attributes: WarehousePickAttributes! colorCodes: [String!]! featuredAsset: Asset }
    "ECOMM-212: ingreso con pares en recepción. pending: cuántos esperan percha; unprinted: cuántos de ellos no tienen su etiqueta impresa."
    type WarehousePendingReceipt { id: ID! createdAt: DateTime! variantId: ID! sku: String! quantity: Int! pending: Int! unprinted: Int! labelBatchId: String! reason: String! "ECOMM-221: orden de ingreso; groupName solo si se unificó a mano." groupId: ID groupName: String orderNumber: Int! product: WarehouseProductInfo }
    "ECOMM-214: ingreso de las últimas 24 horas con la misma variante y cantidad."
    type WarehouseSimilarReceipt { variantId: ID! sku: String! quantity: Int! minutesAgo: Int! reason: String! }
    "ECOMM-212: stock anterior sin percha ni QR."
    type WarehousePendingLegacy { variantId: ID! sourceLocationId: ID! sku: String! sourceName: String! onHand: Int! allocated: Int! product: WarehouseProductInfo }
    type WarehousePendingReception { receipts: [WarehousePendingReceipt!]! legacy: [WarehousePendingLegacy!]! }
    input WarehouseLegacyInput { variantId: ID! sourceLocationId: ID! }
    input RejectWarehousePendingInput { receiptIds: [ID!] legacy: [WarehouseLegacyInput!] reasonCode: String! reason: String! }
    input MergeWarehouseReceiptsInput { receiptIds: [ID!] legacy: [WarehouseLegacyInput!] name: String! requestKey: String! }
    type WarehouseRejectResult { pairs: Int! }
    type WarehouseReceiptGroup { groupId: ID! groupName: String! receipts: Int! }
    type WarehouseReceptionStock { variantId: ID! sku: String! count: Int! }
    type WarehouseReceipts { receipts: [WarehouseReceiptRecord!]! inReception: [WarehouseReceptionStock!]! }
    "ECOMM-205: pares en percha de la variante en una posición de una de sus perchas; relocation: cuántos esperan reubicarse."
    type WarehousePickPosition { shelfId: ID! shelfCode: String! code: String! level: Int column: Int pairs: Int! relocation: Int! }
    type WarehousePickShelf { shelfId: ID! code: String! quantity: Int! scanned: Int! }
    type WarehousePickLine { id: ID! variantId: ID! sku: String! "ECOMM-205: pares de la variante por reubicar y posiciones en sus perchas, en orden de recorrido." relocationPending: Int! positions: [WarehousePickPosition!]! "ECOMM-145" productName: String! productCode: String! variantName: String! quantity: Int! scanned: Int! unlocated: Int! shelves: [WarehousePickShelf!]! "Foto del calzado (ECOMM-169): la de la variante o, si no tiene, la del producto." featuredAsset: Asset "ECOMM-180" attributes: WarehousePickAttributes! }
    "ECOMM-180: atributos del par para encontrarlo en la percha; vacíos si la variante no tiene esa opción."
    type WarehousePickAttributes { talla: String! color: String! capellada: String! suela: String! }
    "ECOMM-149: cliente del pedido en Alistamiento: nombre, ciudad y provincia de envío, y teléfono."
    type WarehousePickCustomer { name: String! city: String! phone: String! }
    type WarehousePickOrder { id: ID! code: String! state: String! placedAt: DateTime! customer: WarehousePickCustomer! lines: [WarehousePickLine!]! }
    type WarehouseScanResult { id: ID! scanned: Int! expected: Int! shelfCode: String! "ECOMM-200: el mismo QR ya estaba validado para esta línea." repeated: Boolean }
    type WarehouseKardexEntry {
        id: ID! createdAt: DateTime! type: String! quantity: Int! sku: String! modelCode: String variantId: ID!
        orderLineId: ID locationCode: String! actorUserId: ID actorName: String operation: String reason: String reasonCode: String
        onHandAfter: Int! allocatedAfter: Int!
        "ECOMM-226: número del movimiento en el almacén, tipo (operación de Bodega o tipo de Vendure), área (ENTRADA, SALIDA, AJUSTE o INTERNO), y de dónde a dónde va."
        sequence: Int! kind: String! area: String! origin: String! destination: String!
    }
    type WarehouseKardexAreaCount { area: String! count: Int! }
    type WarehouseScanLookup { variantId: ID! sku: String! variantName: String! source: String! "ECOMM-200: estado y percha del par del QR; vacíos para un código de barras con el SKU o un QR sin par." pairState: String pairShelfCode: String "ECOMM-207: QR de la caja leída (por su QR o su código de barras corto)." pairCode: String "ECOMM-214: posición en la percha, ficha del calzado y motivo por el que no se puede llevar a una percha (vacío si se puede)." pairPosition: String relocationPending: Boolean! product: WarehouseProductInfo placementError: String }
    type WarehouseKardex { totalItems: Int! items: [WarehouseKardexEntry!]! "ECOMM-226: movimientos por área con los demás filtros, para las pestañas." areaCounts: [WarehouseKardexAreaCount!]! }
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
    input CreateWarehouseShelfInput { code: String! description: String sourceLocationId: ID "ECOMM-205" levels: Int columnsPerLevel: [Int!] }
    "ECOMM-205: forma y descripción de una percha. No se puede quitar una posición que tiene pares."
    input UpdateWarehouseShelfInput { id: ID! description: String levels: Int! columnsPerLevel: [Int!] }
    input WarehousePairFilter { shelfId: ID "0: sin posición" level: Int column: Int state: String search: String skip: Int take: Int }
    type WarehouseShelfCell { shelfId: ID! level: Int column: Int pairs: Int! picked: Int! relocation: Int! }
    "ECOMM-209: cajas con QR de una variante en una posición de la percha."
    type WarehouseShelfProduct { "ECOMM-212" product: WarehouseProductInfo variantId: ID! sku: String! variantName: String! level: Int column: Int pairs: Int! picked: Int! relocation: Int! }
    type WarehouseShelfMap { shelves: [WarehouseShelf!]! cells: [WarehouseShelfCell!]! }
    type WarehousePairListItem { code: String! sku: String! variantName: String! state: String! location: String position: String! relocationPending: Boolean! updatedAt: DateTime! }
    type WarehousePairList { totalItems: Int! items: [WarehousePairListItem!]! }
    type WarehouseRelocationTask { code: String! sku: String! variantName: String! shelfCode: String! position: String! since: DateTime! orderCode: String! }
    "ECOMM-202: reasonCode es obligatorio en un ajuste: DIFERENCIA_CONTEO, DETERIORO, ERROR_REGISTRO, MUESTRA u OTRO."
    input WarehouseStockInput { variantId: ID! shelfId: ID! quantity: Int! reason: String reasonCode: String }
    "ECOMM-214: el ingreso siempre entra a recepción; la percha se elige al ubicar cada caja. ECOMM-200: requestKey (8 a 100 caracteres) hace que un reintento no sume dos veces."
    input WarehouseReceiveInput { variantId: ID! quantity: Int! reason: String requestKey: String "ECOMM-221: la misma clave (8 a 60 caracteres) en todas las variantes de un guardado las reúne en una orden de ingreso." orderKey: String }
    input WarehouseSimilarReceiptInput { variantId: ID! quantity: Int! requestKey: String }
    input WarehouseSerializeInput { variantId: ID! shelfId: ID! quantity: Int! requestKey: String }
    "ECOMM-200: code es el QR del par; shelf, el QR de la percha (SBS1:) o su código visible."
    input WarehousePlacePairInput { code: String! shelf: String! "ECOMM-205: nivel y columna elegidos en pantalla." level: Int column: Int }
    input WarehousePlacementInput { variantId: ID! sourceLocationId: ID! shelfId: ID! quantity: Int! }
    "ECOMM-216: cajas con QR de una variante en una posición de la percha que se pueden trasladar. free: pares sin reserva en la percha, el tope para llevarlos a otra."
    type WarehouseMovableStock { variantId: ID! sku: String! level: Int column: Int codes: [String!]! free: Int! product: WarehouseProductInfo }
    type WarehouseMoveResult { boxes: Int! shelfCode: String! position: String! }
    "ECOMM-216: traslada esas cajas a una posición. reasonCode: REORGANIZACION, FALTA_ESPACIO, MAL_UBICADO, CERCA_DESPACHO, PERCHA_FUERA_DE_USO u OTRO (con otherReason)."
    input WarehouseMoveBoxesInput { fromShelfId: ID! toShelfId: ID! level: Int column: Int codes: [String!]! reasonCode: String! otherReason: String }
    input WarehouseMoveInput { variantId: ID! fromShelfId: ID! toShelfId: ID! quantity: Int! reason: String! }
    "ECOMM-200: shelfId solo hace falta para un QR sin par; con par se usa la percha donde está registrado."
    input WarehouseScanInput { orderLineId: ID! shelfId: ID code: String! }
    input WarehouseKardexFilter { from: String to: String type: String "ECOMM-226" kind: String area: String sku: String userId: ID skip: Int take: Int }
    "ECOMM-158: trabajo pendiente del almacén activo: comprobantes por revisar, pedidos pagados por alistar y alistados por despachar."
    type WarehousePendingWork { toReview: Int! toPick: Int! toDispatch: Int! }
    "ECOMM-202: batchId es el lote de los QR nuevos, para imprimirlos desde Etiquetas; repeated indica que la solicitud ya se había hecho."
    type WarehouseRelabelResult { batchId: String! variantId: ID! sku: String! codes: [String!]! repeated: Boolean! message: String! }
    type WarehouseShelfPairs { shelfId: ID! shelfCode: String! variantId: ID! sku: String! registered: Int! }
    "ECOMM-202: requestKey (8 a 80 letras, números o guiones) hace que un reintento devuelva el mismo resultado."
    input WarehouseReplaceLabelInput { code: String! reason: String! requestKey: String! }
    "ECOMM-202: readableCodes son los QR legibles de la variante leídos en la percha; damaged, las cajas con QR ilegible."
    input WarehouseReplaceUnreadableInput { shelf: String! variantId: ID! readableCodes: [String!]! damaged: Int! reason: String! requestKey: String! }
    "ECOMM-201: un evento del historial de un par."
    type WarehousePairEventRecord { type: String! fromState: String toState: String location: String note: String! orderCode: String createdAt: DateTime! }
    "ECOMM-201: estado actual de un QR. state es SIN_PAR si el código es de stock anterior."
    type WarehousePairInfo { code: String! variantId: ID! sku: String! variantName: String! state: String! stateLabel: String! location: String orderCode: String events: [WarehousePairEventRecord!]!
        "ECOMM-205: posición en la percha, tarea por reubicar, fecha del pedido y del despacho (para la devolución)."
        position: String! relocationPending: Boolean! orderPlacedAt: DateTime dispatchedAt: DateTime }
    "ECOMM-201: resultado de un cambio de un par; repeated indica que ya estaba hecho."
    type WarehousePairChange { code: String! sku: String! state: String! location: String repeated: Boolean! message: String! }
    type WarehousePairReturn { returned: WarehousePairChange! replacement: WarehousePairChange }
    type WarehouseIsolatedPair { code: String! sku: String! variantName: String! state: String! since: DateTime! note: String! }
    "ECOMM-201: action es CONTADO, FALTA, MOVER, ENCONTRADO o REVISAR."
    type WarehouseCountLine { code: String! sku: String! state: String location: String action: String! }
    type WarehouseCountUnserialized { sku: String! pending: Int! }
    "ECOMM-201: conteo cíclico de una percha. Las diferencias solo se calculan mientras está ABIERTO; result guarda lo aplicado (JSON)."
    type WarehouseCount { id: ID! shelfId: ID! shelfCode: String! "ECOMM-205" shelfScanCode: String! state: String! createdAt: DateTime! closedAt: DateTime scanned: Int! expected: Int! counted: Int! missing: [WarehouseCountLine!]! extra: [WarehouseCountLine!]! unserialized: [WarehouseCountUnserialized!]! result: String }
    type WarehouseCountScanResult { repeated: Boolean! line: WarehouseCountLine! scanned: Int! }
    "ECOMM-201: state es CUARENTENA, DANADO o IMPAR."
    input WarehouseIsolatePairInput { code: String! state: String! reason: String! }
    "ECOMM-201: state es PERDIDO (par en percha que no aparece) o ANULADO (par aislado o en recepción)."
    input WarehouseWriteOffPairInput { code: String! state: String! reason: String! "ECOMM-205: ROBO, DETERIORO, PERDIDA u OTRO." reasonCode: String! }
    "ECOMM-201: shelf (QR o código de la percha) o isolateAs; replacementCode para un cambio de talla."
    input WarehouseReturnPairInput { code: String! shelf: String "ECOMM-205" level: Int column: Int isolateAs: String reason: String! replacementCode: String }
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
        "ECOMM-216"
        warehouseMovableStock(shelfId: ID!): [WarehouseMovableStock!]!
        warehouseInventory(search: String): [WarehouseStock!]!
        "Variante del almacén activo para un QR individual SBX1, el código de barras de la caja (SBC) o un código de barras con el SKU (solo lectura)."
        warehouseScanLookup(code: String!): WarehouseScanLookup!
        warehouseUnlocatedStock: [WarehouseUnlocatedStock!]!
        warehousePickOrders: [WarehousePickOrder!]!
        warehouseKardex(filter: WarehouseKardexFilter): WarehouseKardex!
        warehouseKardexActors: [WarehouseKardexActor!]!
        "ECOMM-200: existencias de perchas que aún no tienen QR por par."
        warehouseSerializationPending: [WarehouseSerializationRow!]!
        "ECOMM-222: variantes del producto que ya tuvieron un ingreso en este almacén."
        warehouseReceivedVariants(productId: ID!): [ID!]!
        "ECOMM-200: ingresos recientes con su lote de etiquetas y pares que esperan percha."
        warehouseReceipts("ECOMM-221: cuántas órdenes traer (30 si falta)." take: Int): WarehouseReceipts!
        "ECOMM-201: estado, ubicación e historial de un QR."
        warehousePair(code: String!): WarehousePairInfo!
        warehouseIsolatedPairs: [WarehouseIsolatedPair!]!
        warehouseCounts: [WarehouseCount!]!
        warehouseCount(id: ID!): WarehouseCount!
        "ECOMM-202: pares EN_PERCHA de una variante en una percha (QR o código visible), para el reemplazo por descarte."
        warehouseShelfPairs(shelf: String!, variantId: ID!): WarehouseShelfPairs!
        "ECOMM-205: perchas con su forma y pares por posición."
        warehouseShelfMap: WarehouseShelfMap!
        "ECOMM-209: productos de una percha, por variante y posición."
        warehouseShelfProducts(shelfId: ID!): [WarehouseShelfProduct!]!
        "ECOMM-205: pares con QR filtrados por percha, posición, estado y texto."
        warehousePairs(filter: WarehousePairFilter): WarehousePairList!
        "ECOMM-205: pares liberados de pedidos cancelados que esperan volver a su lugar."
        warehouseRelocationTasks: [WarehouseRelocationTask!]!
        "ECOMM-212: pares que entraron al almacén y no tienen percha."
        warehousePendingReception: WarehousePendingReception!
        "ECOMM-214: ingresos de las últimas 24 horas que repiten variante y cantidad, para avisar antes de registrar."
        warehouseSimilarReceipts(items: [WarehouseSimilarReceiptInput!]!): [WarehouseSimilarReceipt!]!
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
        "ECOMM-205: niveles, columnas y descripción de una percha. Solo el Administrador."
        updateWarehouseShelf(input: UpdateWarehouseShelfInput!): WarehouseShelf!
        receiveWarehouseStock(input: WarehouseReceiveInput!): WarehouseReceipt!
        "ECOMM-212: los pares sin percha elegidos dejan de contar como stock. Solo el Administrador."
        rejectWarehousePending(input: RejectWarehousePendingInput!): WarehouseRejectResult!
        "ECOMM-212 y ECOMM-221: unifica órdenes de ingreso con pares sin percha en una sola; el stock anterior sin QR recibe uno por par."
        mergeWarehouseReceipts(input: MergeWarehouseReceiptsInput!): WarehouseReceiptGroup!
        "ECOMM-200: da un QR a pares que ya estaban en una percha, sin mover stock."
        serializeWarehouseStock(input: WarehouseSerializeInput!): WarehouseReceipt!
        "ECOMM-200: ubica (desde recepción) o traslada (entre perchas) un par escaneando su QR y la percha."
        placeWarehousePair(input: WarehousePlacePairInput!): WarehousePairPlacement!
        placeWarehouseStock(input: WarehousePlacementInput!): WarehouseReceipt!
        moveWarehouseStock(input: WarehouseMoveInput!): WarehouseReceipt!
        "ECOMM-216"
        moveWarehouseBoxes(input: WarehouseMoveBoxesInput!): WarehouseMoveResult!
        adjustWarehouseStock(input: WarehouseStockInput!): WarehouseReceipt!
        scanWarehousePair(input: WarehouseScanInput!): WarehouseScanResult!
        "ECOMM-201: aísla un par en cuarentena (no se vende)."
        isolateWarehousePair(input: WarehouseIsolatePairInput!): WarehousePairChange!
        "ECOMM-201: baja de un par (−1). Solo el Administrador."
        writeOffWarehousePair(input: WarehouseWriteOffPairInput!): WarehousePairChange!
        "ECOMM-201: devolución de un par despachado (+1), con cambio de talla opcional."
        returnWarehousePair(input: WarehouseReturnPairInput!): WarehousePairReturn!
        startWarehouseCount(shelfId: ID!): WarehouseCount!
        scanWarehouseCount(countId: ID!, code: String!): WarehouseCountScanResult!
        cancelWarehouseCount(id: ID!): WarehouseCount!
        "ECOMM-201: aplica las diferencias del conteo. Solo el Administrador."
        applyWarehouseCount(id: ID!): WarehouseCount!
        "ECOMM-202: QR nuevo para un par cuya etiqueta está dañada pero se lee."
        replaceWarehousePairLabel(input: WarehouseReplaceLabelInput!): WarehouseRelabelResult!
        "ECOMM-202: QR nuevos, por descarte, para las cajas de una percha cuyo QR ya no se lee."
        replaceUnreadableWarehouseLabels(input: WarehouseReplaceUnreadableInput!): WarehouseRelabelResult!
    }
`;
