# season-campaigns Specification

## Purpose
Campañas de temporada del marketplace: el superadministrador las crea con un descuento sin código, envío gratis desde un monto mínimo o ambos, y cada taller decide si se suma. Solo los productos y el envío de los talleres sumados llevan la oferta, y cada taller sumado paga su parte.

## Requirements

### Requirement: Campañas de temporada del superadministrador
El superadministrador SHALL crear campañas de temporada con nombre, fecha de inicio y fecha de fin (incluida, en hora de Ecuador, hasta 120 días), un porcentaje de descuento sin código de 1 % a 90 % y envío gratis desde un monto mínimo, al menos uno de los dos. SHALL poder editarlas, pausarlas, reanudarlas y borrarlas. Los talleres no SHALL poder crearlas.

#### Scenario: Campaña sin oferta
- **WHEN** el superadministrador crea una campaña sin porcentaje ni envío gratis
- **THEN** el servidor la rechaza y pide al menos uno de los dos

#### Scenario: Taller que intenta crear una campaña
- **WHEN** un taller llama a la mutación para crear una campaña
- **THEN** el servidor la rechaza por falta de permisos

### Requirement: Cambios con talleres sumados
Cuando una campaña tiene al menos un taller sumado, el servidor SHALL rechazar cambios del porcentaje, del monto mínimo y de la fecha de inicio, y SHALL aceptar cambios del nombre y de la fecha de fin.

#### Scenario: Cambiar el porcentaje
- **GIVEN** una campaña del 15 % con un taller sumado
- **WHEN** el superadministrador la cambia a 20 %
- **THEN** el servidor rechaza el cambio y la campaña sigue con 15 %

### Requirement: Cada taller decide si se suma
Cada taller SHALL ver las campañas vigentes o próximas en Multivendedor → Campañas y SHALL poder sumarse, no participar o dejar de participar. Mientras no decida, la campana del dashboard SHALL avisarle. El descuento y el envío gratis SHALL aplicarse solo a los talleres sumados; dejar de participar no SHALL cambiar los pedidos ya reservados.

#### Scenario: Taller sin decidir
- **GIVEN** una campaña vigente y un taller que no decidió
- **WHEN** el taller abre el dashboard
- **THEN** la campana muestra «Nueva campaña» y sus productos se venden sin el descuento

### Requirement: Descuento de la campaña en el carrito
El porcentaje de la campaña SHALL descontarse de cada producto de los talleres sumados, sin código, mientras la campaña esté vigente y no pausada. Al reservar, el pedido de cada taller SHALL conservar ese descuento.

#### Scenario: Carrito con un taller sumado y otro no
- **GIVEN** una campaña del 15 % con Nike sumado y Wonderland sin sumarse
- **WHEN** el comprador tiene en el carrito un par de Nike de $71,50 y uno de Wonderland de $33,00
- **THEN** el par de Nike queda en $60,78 y el de Wonderland en $33,00

### Requirement: Envío gratis de la campaña
El envío gratis SHALL aplicarse cuando el carrito completo, con IVA, alcanza el monto mínimo. SHALL cubrir solo la parte del envío de los talleres sumados (su envío aparte y su parte del comunitario), o el envío completo si todos se sumaron. Junto con otras promociones de envío, el envío no SHALL quedar en negativo.

#### Scenario: Envío comunitario con un taller sumado
- **GIVEN** una campaña con envío gratis desde $50, Nike sumado y Wonderland no, y un envío comunitario de $2,50 entre los dos
- **WHEN** el carrito suma $93,78
- **THEN** el envío baja a $1,25 y el resumen del pago dice que se descuenta la parte de los talleres sumados

#### Scenario: Otra promoción de envío gratis activa
- **GIVEN** otra promoción que ya deja el envío en $0
- **WHEN** el carrito alcanza el monto de la campaña
- **THEN** el envío queda en $0, no en negativo

### Requirement: El taller sumado paga su envío gratis
Al reservar, el envío de los talleres con envío gratis SHALL quedar en cero en su pedido y el resto SHALL repartirse entre los demás talleres. La suma de los pedidos de taller SHALL seguir igual al pedido del comprador.

#### Scenario: Reserva con envío gratis parcial
- **GIVEN** el carrito de Nike y Wonderland con envío de $1,25 después de la campaña
- **WHEN** el comprador reserva
- **THEN** el pedido de Nike tiene envío $0, el de Wonderland $1,25, y la suma es igual al total del comprador

### Requirement: Campañas en la tienda
Mientras una campaña tenga talleres sumados, la tienda SHALL mostrarla en un aviso sobre el encabezado con su oferta y su último día. Las tarjetas de los talleres sumados SHALL mostrar el precio con descuento, el precio normal tachado y una etiqueta con el porcentaje que no dependa solo del color. La ficha SHALL explicar el descuento y el envío gratis de ese taller.

#### Scenario: Tarjeta de un taller sumado
- **GIVEN** una campaña del 15 % con Nike sumado
- **WHEN** el comprador busca un modelo de Nike de $71,50
- **THEN** la tarjeta muestra $60,78, $71,50 tachado y «-15 %», y un lector de pantalla anuncia el precio con descuento, el normal y la campaña
