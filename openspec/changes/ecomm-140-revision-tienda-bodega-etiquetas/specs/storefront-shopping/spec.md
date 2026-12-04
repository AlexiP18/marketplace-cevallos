## ADDED Requirements

### Requirement: Favoritos por cuenta
Los favoritos SHALL guardarse por cuenta de cliente. Dos clientes que inician sesión en el mismo navegador SHALL ver cada uno solo sus favoritos. Sin sesión, la lista SHALL estar vacía y el corazón no SHALL guardar nada. La lista compartida anterior, que no se puede atribuir a una cuenta, SHALL descartarse.

#### Scenario: Dos cuentas en el mismo navegador
- **GIVEN** Ana guardó dos favoritos y cerró sesión
- **WHEN** Luis inicia sesión en el mismo navegador
- **THEN** «Mis favoritos» de Luis está vacío
- **AND** al volver Ana ve sus dos favoritos

### Requirement: Características del par en el carrito
Cada línea del carrito lateral SHALL mostrar el nombre del modelo, el precio, el color, la talla, la capellada y la suela que tenga la variante, la cantidad de pares y el SKU.

#### Scenario: Par con todas sus opciones
- **GIVEN** un cliente con 2 pares del Botín Urban, color café, talla 38, capellada cuero y suela caucho
- **WHEN** abre el carrito lateral
- **THEN** la línea muestra «Color café», «Talla 38», «Capellada cuero», «Suela caucho» y «Cantidad: 2 pares»
