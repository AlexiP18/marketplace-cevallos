## ADDED Requirements

### Requirement: Consulta por WhatsApp desde las tarjetas de producto
Las tarjetas de producto SHALL ofrecer consultar por WhatsApp al taller dueño, con un mensaje que nombre el producto e incluya su enlace. SHALL usarse el WhatsApp o el celular de Ecuador del taller, y no SHALL mostrarse el botón si el taller lo ocultó, si no tiene un número válido o si el producto no tiene un único taller activo.

#### Scenario: Consulta desde el listado
- **GIVEN** un producto de un taller activo con WhatsApp
- **WHEN** el comprador pulsa «Consultar por WhatsApp» en su tarjeta
- **THEN** se abre WhatsApp con ese taller y un mensaje con el nombre y el enlace del producto

#### Scenario: WhatsApp oculto
- **GIVEN** un taller que ocultó su WhatsApp en su página de la tienda
- **WHEN** se muestran sus productos
- **THEN** sus tarjetas no muestran el botón

#### Scenario: Producto sin un único taller activo
- **GIVEN** un producto cuyo taller está suspendido, o que pertenece a más de un taller
- **WHEN** se muestra su tarjeta
- **THEN** la tarjeta no muestra el botón de WhatsApp
