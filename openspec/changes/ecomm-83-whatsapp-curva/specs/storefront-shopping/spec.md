## ADDED Requirements

### Requirement: Consulta por WhatsApp de una curva mayorista
En el catálogo Mayorista B2B, con una curva de pares armada, «Consultar por WhatsApp» SHALL abrir un mensaje con el producto, sus detalles, el enlace de su imagen, cada talla con sus pares en orden de talla, el total de pares y su precio, y el enlace a la ficha. Sin curva, el mensaje SHALL ser la consulta general del producto.

#### Scenario: Curva de tres tallas
- **GIVEN** una curva de 2 pares de las tallas 21, 22 y 24 de un producto a $33,00 el par
- **WHEN** el comprador pulsa «Consultar por WhatsApp»
- **THEN** el mensaje lista «Talla 21: 2 pares», «Talla 22: 2 pares» y «Talla 24: 2 pares» y termina con «Total: 6 pares · $198,00» y el enlace a la ficha

#### Scenario: Cambio de la curva
- **WHEN** el comprador resta un par antes de pulsar el botón
- **THEN** el mensaje refleja la nueva cantidad y el nuevo total
