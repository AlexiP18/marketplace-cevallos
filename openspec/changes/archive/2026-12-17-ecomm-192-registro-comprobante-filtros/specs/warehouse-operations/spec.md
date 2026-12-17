## ADDED Requirements

### Requirement: Buscador y filtros en las listas de Pagos y despacho
Las listas «Por revisar», «Revisado», «Cancelado», «Por despachar» y «Despachados» SHALL tener un buscador por cliente, correo, celular, código, producto o fecha, sin distinguir tildes ni mayúsculas. «Filtros» SHALL ofrecer fecha, cliente y un valor propio de la pestaña. Con búsqueda o filtros activos, la lista SHALL mostrar cuántos pedidos coinciden y «Limpiar filtros». Los filtros MUST NOT cambiar qué pedidos ve cada canal.

#### Scenario: Valores de cada pestaña
- **WHEN** el despachador abre «Filtros»
- **THEN** la fecha ofrece hoy, últimos 7 días, últimos 30 días o un rango; el tercer filtro es el estado del comprobante en la revisión, el alistamiento en «Por despachar» y el transportista en «Despachados»

#### Scenario: Buscar por cliente
- **WHEN** el despachador escribe «penaloza» en «Por revisar»
- **THEN** ve solo los pedidos de Joel Peñaloza y «Mostrando 1 de 3»

#### Scenario: Despachados de la semana por transportista
- **WHEN** el despachador elige «Últimos 7 días» y el transportista «Servientrega» en «Despachados»
- **THEN** ve solo los pedidos despachados por Servientrega en los últimos 7 días

#### Scenario: Aviso que lleva a un pedido
- **GIVEN** filtros activos
- **WHEN** el despachador abre un pedido desde un aviso
- **THEN** los filtros se limpian y el pedido se ve seleccionado
