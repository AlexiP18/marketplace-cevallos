## ADDED Requirements

### Requirement: Pago con el enlace de una billetera digital
Al pagar a cada taller, la tienda SHALL mostrar el QR de cada billetera si existe y, si la billetera tiene enlace de pago, un botón «Pagar con …» que abra el enlace en otra pestaña, junto al dominio de destino. El pago con billetera SHALL seguir requiriendo el comprobante.

#### Scenario: Billetera con QR y enlace
- **GIVEN** un taller con DeUna (QR y enlace) y Peigo (solo QR)
- **WHEN** el comprador llega al pago de ese taller
- **THEN** ve los dos QR y un solo botón «Pagar con DeUna», con el dominio del enlace
