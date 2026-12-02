# marketplace-coupons Specification

## Purpose
Cupones de descuento que cada taller crea para sus productos y que el comprador aplica en el paso «Pago» al pedido de ese taller.

## Requirements

### Requirement: Cupones del taller
Cada taller SHALL crear cupones de descuento para sus productos, con un código único, un porcentaje entero de 1 % a 90 %, los productos a los que se aplica (solo suyos), y vencimiento y usos opcionales. SHALL poder activarlos, desactivarlos y borrarlos. El superadministrador SHALL ver los cupones de todos los talleres.

#### Scenario: Código repetido
- **WHEN** un taller crea un cupón con un código que ya existe
- **THEN** el servidor lo rechaza y le pide otro

### Requirement: Cupón en el paso Pago
En el paso «Pago», el comprador SHALL poder aplicar un cupón al pedido de un taller mientras esa parte sigue sin pagar y sin comprobante en revisión o aprobado. El cupón SHALL ser de ese taller y aplicarse a algún producto del pedido. El descuento SHALL aplicarse a cada producto del cupón por separado, sin cambiar el envío, y SHALL bajar el importe a pagar a ese taller. Hasta enviar el comprobante, el comprador SHALL poder quitarlo.

#### Scenario: Descuento por producto
- **GIVEN** un cupón del 25 % de Wonderland para la bota, y un pedido con dos botas y una sandalia de Wonderland
- **WHEN** el comprador lo aplica en el paso «Pago»
- **THEN** solo las botas tienen el descuento, el envío no cambia y el importe a pagar a Wonderland baja lo mismo

#### Scenario: Comprobante enviado
- **GIVEN** el comprador ya envió el comprobante de Wonderland
- **WHEN** intenta quitar o aplicar un cupón de Wonderland
- **THEN** el servidor lo rechaza

### Requirement: Usos de los cupones en una consulta
La lista de cupones SHALL obtener los usos de todos sus cupones con una sola consulta agrupada por promoción, sin recorrer los pedidos por cada cupón.

#### Scenario: Superadministrador con muchos cupones
- **WHEN** el superadministrador abre la lista de cupones de todos los talleres
- **THEN** los usos se calculan con una consulta y cada cupón muestra los pedidos de su taller que lo aplicaron
