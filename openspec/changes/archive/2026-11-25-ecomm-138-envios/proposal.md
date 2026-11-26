## Why
ECOMM-138: https://linear.app/joel-penaloza/issue/ECOMM-138

- **Transportistas:** debían distinguirse entre operadoras de courier y encomiendas de cooperativas de bus, con logo. Solo el superadministrador debía crearlos y fijar sus tarifas; cada almacén, solo el costo de su entrega en persona.
- **Envío comunitario:** debía rotar entre los almacenes adscritos.
- **Página de Envíos del almacén:**
  - el origen fijo en Tungurahua, con el cantón en una lista;
  - el peso en libras con un contador;
  - el envío comunitario como interruptor en la cabecera;
  - tablas referenciales por provincia y una calculadora.

## What Changes
- **Servidor (`shipping`):**
  - `ShippingCarrier.kind` (`COURIER`, `BUS`, `OWN_DELIVERY`) y `logo`.
  - Las filas de un almacén pasan a ser su preferencia sobre un transportista de la lista: si lo ofrece y, en la entrega propia, sus tarifas.
  - `saveShippingCarrier` y `deleteShippingCarrier` solo en la lista base. Se quita `importBaseShippingCarrier`.
  - Mutaciones nuevas: `setShippingCarrierOffered`, `saveOwnDeliveryRates` y `setCommunityShipping`. Consulta nueva: `communityShippingRotation`.
  - El origen se valida contra los nueve cantones de Tungurahua.
  - **Rotación:** `CommunityShipmentService.assignTurn` elige al azar, con bloqueo, entre los almacenes adscritos que no tuvieron turno en el ciclo. Guarda un turno por pedido en `community_shipping_turn`. El almacén de turno participa en el envío aunque no tenga pares en el pedido.
  - El envío comunitario se cotiza desde Cevallos con los transportistas de la lista, sin la entrega propia.
- **Migración `1791779100000`:** tipo y logo de los transportistas, tabla de turnos y origen en Tungurahua.
- **Reglas puras (`shipping-rules.ts`):** tipos, cantones, libras ↔ kg, `provinceRateTable` y `shippingCostDetail`.
- **Dashboard:**
  - superadministrador: transportistas por tipo, con logo y editor;
  - almacén: interruptor de envío comunitario en la cabecera, origen fijo con cantón, peso por par en libras con contador, elección de transportistas y costo de la entrega propia;
  - para ambos: turnos del envío comunitario, tabla referencial por provincia para 1 y 2 pares, y calculadora.
  - El peso por par del producto se escribe en libras (`pair-weight-lb-input`) y se sigue guardando en kg.
- **Tienda:**
  - Logo del transportista en el checkout.
  - En el envío comunitario se elige el transportista y se indica que lo despacha el taller de turno.

## Impact
- **Carritos en curso:** si eligieron un transportista copiado por un almacén, deben volver a elegir. Los pedidos reservados conservan su envío.
- **Transportistas propios de un almacén creados antes, sin transportista base:** dejan de ofrecerse.
- **Almacenes con origen fuera de Tungurahua:** pasan a Cevallos.
