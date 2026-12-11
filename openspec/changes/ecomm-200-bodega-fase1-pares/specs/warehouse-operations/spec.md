## MODIFIED Requirements

### Requirement: Recepción física RF-05
Un administrador o bodeguero SHALL recibir pares de una variante exacta con una cantidad entera positiva, en una percha activa o en la recepción del almacén. La confirmación SHALL sumar el stock físico de Vendure en esa ubicación, crear un par con QR por unidad y asentar usuario y referencia en una transacción. Repetir la misma clave de solicitud SHALL devolver el ingreso registrado sin volver a sumar.

#### Scenario: Recepción del taller
- **GIVEN** una variante sin stock en la percha `P-A01`
- **WHEN** el bodeguero confirma cinco pares recibidos
- **THEN** la ubicación muestra cinco pares y el kardex registra un ajuste de entrada asociado al usuario

#### Scenario: Ingreso en recepción
- **WHEN** el bodeguero confirma tres pares sin elegir percha
- **THEN** quedan tres pares con QR en recepción, que no se venden hasta ubicarlos en una percha

#### Scenario: Reintento tras un corte
- **GIVEN** un ingreso de tres pares ya registrado con una clave
- **WHEN** el dashboard reenvía la misma solicitud
- **THEN** el servidor devuelve ese ingreso y el stock sigue en tres

### Requirement: Traslado entre perchas
El bodeguero o administrador SHALL poder mover pares libres entre dos perchas de su canal; el total del inventario SHALL permanecer igual y ambas ubicaciones SHALL quedar asentadas en el kardex. Por cantidad, con un motivo, SHALL moverse solo pares sin QR. Un par con QR SHALL trasladarse escaneando su QR y la percha de destino.

#### Scenario: Reorganización de bodega
- **GIVEN** cuatro pares libres sin QR en `P-A01`
- **WHEN** el bodeguero traslada dos a `P-B02`
- **THEN** la primera percha queda con dos pares, la segunda recibe dos y el kardex registra la salida y la entrada

#### Scenario: Pares con QR por cantidad
- **GIVEN** dos pares con QR en `P-A01`
- **WHEN** el bodeguero intenta trasladar uno por cantidad
- **THEN** el servidor lo rechaza e indica trasladarlos escaneando cada par

### Requirement: Alistamiento asistido RF-08
El sistema SHALL listar pedidos con pago confirmado con variante, cantidad y percha asignada, y sus líneas en el orden de sus perchas. El bodeguero SHALL escanear un QR `SBX1:<uuid>` por caja. El servidor SHALL verificar canal, pedido, variante y cantidad asignada en la percha. Si el QR tiene par, SHALL usar la percha donde está y exigir que esté en percha.

#### Scenario: Disponibilidad de perchas activas
- **WHEN** se publica disponibilidad o se intenta una nueva reserva
- **THEN** Al reservar stock para un pedido nuevo y publicar disponibilidad, Vendure SHALL utilizar exclusivamente perchas activas del canal propietario. El stock anterior sin percha SHALL conservarse, pero no ofrecerse como disponible para una nueva reserva hasta regularizar su ubicación.

#### Scenario: QR equivocado
- **GIVEN** un pedido que requiere la variante 123 desde `P-A01`
- **WHEN** el bodeguero escanea una etiqueta individual de la variante 456
- **THEN** se rechaza la lectura y el par sigue pendiente

#### Scenario: Par todavía en recepción
- **WHEN** el bodeguero escanea el QR de un par que sigue en recepción
- **THEN** se rechaza la lectura y se indica ubicarlo primero en una percha

#### Scenario: Doble escaneo
- **GIVEN** un par ya validado para una línea
- **WHEN** se escanea otra vez para la misma línea
- **THEN** el servidor responde que ya estaba validado y no cuenta un par más

## ADDED Requirements

### Requirement: Pares serializados con estado
Cada par con QR SHALL tener un estado: en recepción, en percha, alistado o despachado. SHALL tener también su ubicación actual. El QR SHALL NOT contener percha ni estado. Solo un par en percha SHALL venderse. Las transiciones permitidas SHALL ser: recepción a percha, percha a percha, percha a alistado, alistado a percha y alistado a despachado.

#### Scenario: Transición no permitida
- **WHEN** se intenta ubicar en una percha un par ya despachado
- **THEN** el servidor lo rechaza y el par conserva su estado

### Requirement: Ubicación por escaneo
El bodeguero o administrador SHALL ubicar un par escaneando su QR y luego el QR o el código visible de la percha. Desde recepción, el par SHALL pasar a la percha con dos asientos de suma cero. Desde otra percha, SHALL trasladarse igual. Escanear un par que ya está en esa percha SHALL NOT registrar nada. Un ingreso SHALL poder repartirse en varias perchas.

#### Scenario: Lote repartido
- **GIVEN** tres pares de un ingreso en recepción
- **WHEN** el bodeguero ubica dos en `P-A01` y uno en `P-B02` escaneándolos
- **THEN** los tres pares se venden y cada uno muestra su percha

### Requirement: Etiqueta escaneable de percha
Cada percha SHALL tener un código `SBS1:<uuid>` único, que no cambia si cambia su código visible. El dashboard SHALL imprimir etiquetas con ese QR y el código visible en grande.

#### Scenario: Percha nueva
- **WHEN** el administrador crea una percha
- **THEN** la percha recibe su código escaneable y aparece en «Imprimir etiquetas de perchas»

### Requirement: Liberación del alistamiento al cancelar
Al cancelarse un pedido completo, sus escaneos de alistamiento SHALL borrarse en la misma transacción, salvo los de líneas con un despacho vigente. Cada par alistado SHALL volver a su percha, y su QR SHALL poder validar otro pedido. La liberación SHALL quedar en el historial del par.

#### Scenario: Pedido cancelado tras alistar
- **GIVEN** un pedido pagado con dos pares escaneados
- **WHEN** se cancela el pedido
- **THEN** los dos pares vuelven a estar en percha y sus QR validan un pedido nuevo

### Requirement: Serialización del stock anterior
El bodeguero o administrador SHALL dar QR a pares sin QR de una percha, sin mover stock. El servidor SHALL rechazar más pares que las existencias sin QR de esa percha y variante. El dashboard SHALL listar, por percha y variante, las existencias sin QR y los QR que sobran.

#### Scenario: Conteo de una percha
- **GIVEN** cinco pares sin QR de una variante en `P-A01`
- **WHEN** el bodeguero les da QR
- **THEN** se crean cinco pares en percha con sus QR, el stock sigue en cinco y la fila desaparece de «Pares sin QR»

### Requirement: Historial inmutable de los pares
Cada cambio de un par SHALL registrar un evento con tipo, estados, ubicación, línea, actor y el asiento del kardex que lo acompañó. La base de datos SHALL rechazar la modificación o el borrado de esos eventos.

#### Scenario: Intento de editar el historial
- **WHEN** se intenta modificar o borrar un evento de un par
- **THEN** la base de datos rechaza la operación
