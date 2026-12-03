## ADDED Requirements

### Requirement: Avance del pedido en vivo
El detalle de un pedido SHALL mostrar junto a su código el avance registrado por el taller: Pendiente de pago, Pago en revisión, Pago aprobado, Alistamiento, Despachado, Entregado o Cancelado. Con varios talleres SHALL mostrar el de cada uno y, en general, el del más atrasado. SHALL actualizarse sin recargar la página, y los avisos de pago SHALL hablar de «el taller» cuando sea uno solo.

#### Scenario: El taller empieza a alistar
- **GIVEN** un comprador con su pedido abierto en «Mis pedidos» y el pago aprobado
- **WHEN** el taller escanea el primer par en Alistamiento
- **THEN** en pocos segundos el distintivo pasa a «Alistamiento» con los pares alistados, sin recargar

#### Scenario: Un solo taller
- **WHEN** el taller de un pedido de un solo taller aprueba el pago
- **THEN** el aviso dice «El taller confirmó tu pago», no «Cada taller»

## MODIFIED Requirements

### Requirement: Dirección de envío en Ecuador
La tienda SHALL vender solo en Ecuador: Vendure SHALL tener a Ecuador como único país habilitado y a sus 24 provincias como regiones `Province` hijas del país. En la dirección de envío, el comprador SHALL elegir la provincia y una ciudad (cantón) de esa provincia, y el país SHALL mostrarse fijo en Ecuador, sin poder enfocarse ni seleccionarse. El modal de dirección SHALL tener una cabecera fija y un pie fijo.

#### Scenario: Elegir provincia y ciudad
- **WHEN** el comprador elige la provincia Tungurahua
- **THEN** la lista de ciudades muestra solo sus 9 cantones, entre ellos Cevallos, y el país dice «Ecuador» sin poder cambiarse ni enfocarse

#### Scenario: Cambiar de provincia
- **GIVEN** un comprador que eligió Tungurahua y Ambato
- **WHEN** cambia la provincia a Pichincha
- **THEN** la ciudad se vacía y la lista ofrece los cantones de Pichincha

#### Scenario: Guardar la dirección
- **WHEN** el comprador completa la dirección y pulsa «Guardar dirección» en el pie del modal
- **THEN** la dirección se guarda con la ciudad, la provincia y el país EC, y queda seleccionada para el envío
