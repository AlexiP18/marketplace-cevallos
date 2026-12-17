## ADDED Requirements

### Requirement: Avisos del comprador sin repetir
La campana de avisos, el modal de despacho y el modal de pago aprobado SHALL mostrar cada pedido de taller una sola vez. Las consultas SHALL pedir solo los pedidos del comprador, sin los pedidos de taller que los componen. Descartar un aviso SHALL quitar solo ese aviso.

#### Scenario: Pedido con tres talleres despachados
- **GIVEN** un comprador con un pedido de tres talleres, los tres despachados
- **WHEN** abre la campana
- **THEN** la campana cuenta 3 avisos, uno por taller, y al descartar uno quedan 2

#### Scenario: Modal de despacho
- **GIVEN** el mismo pedido sin avisos previos en ese navegador
- **WHEN** el comprador abre «Mis pedidos»
- **THEN** el modal de despacho lista los tres talleres, cada uno una vez

### Requirement: Selección limpia al agregar al carrito
En la ficha del producto, cuando todos los pares pedidos se agregan al carrito, la tienda SHALL limpiar las características elegidas y quitarlas de la dirección sin dejar una entrada en el historial. Si el botón «Agregar al carrito» tenía el foco, este SHALL pasar al bloque de características. Mientras agrega, el botón SHALL seguir activo y anunciar que está ocupado.

#### Scenario: Agregar y elegir otra combinación
- **GIVEN** talla 40, color negro, capellada y suela elegidos
- **WHEN** el comprador pulsa «Agregar al carrito» y se agregan los pares
- **THEN** aparece «Agregado al carrito» y ninguna característica queda elegida

#### Scenario: Menos pares de los pedidos
- **GIVEN** una combinación con menos pares disponibles que los pedidos
- **WHEN** el comprador la agrega al carrito
- **THEN** se avisa cuántos pares se agregaron y la selección se queda
