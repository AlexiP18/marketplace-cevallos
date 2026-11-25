## ADDED Requirements

### Requirement: Dirección de envío en Ecuador
La tienda SHALL vender solo en Ecuador: Vendure SHALL tener a Ecuador como único país habilitado y a sus 24 provincias como regiones `Province` hijas del país. En la dirección de envío, el comprador SHALL elegir primero la provincia y, a su lado, una ciudad (cantón) de esa provincia, y el país SHALL mostrarse fijo en Ecuador. El modal de dirección SHALL tener una cabecera fija (ícono, título y cerrar) y un pie fijo (indicación, cancelar y guardar).

#### Scenario: Elegir provincia y ciudad
- **WHEN** el comprador elige la provincia Tungurahua
- **THEN** la lista de ciudades muestra solo sus 9 cantones, entre ellos Cevallos, y el país dice «Ecuador» sin poder cambiarse

#### Scenario: Cambiar de provincia
- **GIVEN** un comprador que eligió Tungurahua y Ambato
- **WHEN** cambia la provincia a Pichincha
- **THEN** la ciudad se vacía y la lista ofrece los cantones de Pichincha

#### Scenario: Guardar la dirección
- **WHEN** el comprador completa la dirección y pulsa «Guardar dirección» en el pie del modal
- **THEN** la dirección se guarda con la ciudad, la provincia y el país EC, y queda seleccionada para el envío
