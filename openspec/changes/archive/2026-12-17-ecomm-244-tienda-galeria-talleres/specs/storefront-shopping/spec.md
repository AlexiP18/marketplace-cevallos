## ADDED Requirements

### Requirement: Galería que se expande en los encabezados
Los encabezados de categoría y de talleres SHALL mostrar hasta tres fotos en dos filas: dos arriba y una abajo a todo el ancho. Al ampliar una foto SHALL ocupar todo el ancho de su fila y su vecina SHALL pasar a la otra fila. Cada foto SHALL tener un botón para ampliarla y un enlace a su producto o taller. El cambio SHALL durar 500 ms o menos y MUST NOT animarse con «reducir movimiento».

#### Scenario: Ampliar con el teclado
- **GIVEN** la categoría Hombre con Samba, Zapatilla Aero y Oxford Clásico en su encabezado
- **WHEN** el comprador enfoca «Ampliar Samba» y pulsa Enter
- **THEN** Samba ocupa la primera fila y Zapatilla Aero y Oxford Clásico comparten la segunda, cada una con su enlace a la ficha

#### Scenario: Talleres en el encabezado
- **WHEN** el comprador abre Talleres
- **THEN** la galería muestra tres talleres, primero los que tienen logo, con el logo centrado sobre el fondo de su página

### Requirement: Tarjetas de talleres que se inclinan
En el listado de talleres, cada tarjeta SHALL inclinarse hacia el cursor del mouse, hasta 6 grados, y volver a su lugar cuando el cursor sale. Con pantalla táctil, lápiz o «reducir movimiento», la tarjeta MUST NOT moverse.

#### Scenario: Movimiento reducido
- **GIVEN** el sistema pide reducir el movimiento
- **WHEN** el comprador pasa el mouse por una tarjeta de taller
- **THEN** la tarjeta no se inclina

## MODIFIED Requirements

### Requirement: Encabezado de talleres
El listado de talleres SHALL abrir con un encabezado destacado y un único `h1` que muestre:
- la cantidad de talleres activos y de modelos publicados;
- cómo se compra (directo al taller, al detal o por mayor, y formas de pago);
- accesos a los talleres;
- la invitación a vender en el marketplace.

Los textos SHALL estar en es, en y de.

#### Scenario: Listado de talleres
- **WHEN** el comprador abre Talleres
- **THEN** ve cuántos talleres activos y modelos publicados hay, cómo se compra, la galería de talleres que lleva a cada uno (en cualquier tamaño de pantalla) y el enlace «Vende con nosotros»

### Requirement: Cinta de talleres en el inicio
Bajo el hero, el inicio SHALL mostrar una cinta con una tarjeta por taller activo. Cada tarjeta SHALL mostrar el logo grande y centrado sobre el fondo de la página del taller, o sus iniciales si no tiene logo, el nombre, el lema o la dirección, los modelos publicados y el precio desde. Cada tarjeta SHALL enlazar a su taller. La cinta SHALL detenerse con el cursor o el foco y tener un botón para pausarla.

#### Scenario: Taller sin logo
- **GIVEN** un taller activo sin logo
- **WHEN** el comprador ve la cinta
- **THEN** el taller aparece con sus iniciales y su nombre

#### Scenario: Cifras del taller
- **GIVEN** Nike con 5 modelos publicados, el más barato a $31,25
- **WHEN** el comprador ve la cinta
- **THEN** la tarjeta de Nike dice «5 modelos» y «desde $31,25»

### Requirement: Trabaja con nosotros en el inicio
El inicio SHALL mostrar la sección «Trabaja con nosotros» con los pasos del registro de un taller en el orden del formulario: confirmar Cevallos, negocio, tributación SRI, administrador, pagos y bancos, y revisión. La sección MUST NOT mostrar antetítulo, título, descripción ni la cinta con el texto «Trabaja con nosotros»; su título SHALL quedar solo para lectores de pantalla. SHALL terminar con un enlace a `/seller-registration`, y los lectores SHALL recibir los pasos como una lista.

#### Scenario: Registrarse desde la sección
- **WHEN** el comprador pulsa «Registrar mi taller» al final de la sección
- **THEN** se abre el registro de taller

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla recorre la sección
- **THEN** anuncia los seis pasos en orden, con su número, título y descripción
