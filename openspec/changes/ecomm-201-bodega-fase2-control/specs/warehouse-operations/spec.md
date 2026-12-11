## ADDED Requirements

### Requirement: Aislamiento de pares
El bodeguero o administrador SHALL aislar un par con QR como en cuarentena, dañado o impar, con un motivo. El par SHALL pasar a la ubicación de cuarentena del almacén, que no se vende, con dos asientos de suma cero. Un par alistado SHALL retirarse antes de su pedido. Solo el Administrador SHALL devolver a una percha un par aislado, escaneándolo junto con la percha.

#### Scenario: Par dañado en percha
- **GIVEN** un par en `P-A01`
- **WHEN** el bodeguero lo aísla como dañado
- **THEN** el par queda en cuarentena, deja de venderse y el total del inventario no cambia

#### Scenario: Par dañado al empacar
- **GIVEN** un par alistado para un pedido
- **WHEN** el bodeguero lo aísla en cuarentena
- **THEN** su escaneo se borra y el pedido pide otro par de la misma percha

### Requirement: Baja de pares
Solo el Administrador SHALL dar de baja un par con un motivo. Un par en percha que no aparece SHALL quedar perdido y un par aislado o en recepción SHALL quedar anulado; ambos descuentan un par. La baja SHALL NOT dejar menos pares que los reservados. Un par perdido que aparece SHALL volver a sumar al escanearlo en una percha.

#### Scenario: Par que no aparece
- **GIVEN** un par en percha que no está físicamente
- **WHEN** el Administrador lo registra como perdido
- **THEN** se descuenta un par del stock y el kardex registra la baja

#### Scenario: Anular sin aislar
- **WHEN** el Administrador intenta anular un par que está en percha
- **THEN** el sistema pide aislarlo primero como dañado o impar

### Requirement: Devoluciones y cambios de talla
El bodeguero o administrador SHALL registrar la devolución de un par despachado a una percha o a cuarentena, lo que suma un par. Su QR SHALL poder alistarse otra vez y el historial SHALL conservar el pedido. En un cambio de talla SHALL salir otro par en percha para la misma línea del pedido, lo que resta un par. El pedido y su pago SHALL NOT cambiar.

#### Scenario: Cambio de talla
- **GIVEN** un par despachado de talla 40
- **WHEN** el bodeguero registra la devolución a `P-A01` y escanea un par de talla 41 como cambio
- **THEN** la talla 40 suma un par en `P-A01` y la talla 41 resta el par que sale para la misma línea

#### Scenario: Par que no fue despachado
- **WHEN** se intenta devolver un par que está en percha
- **THEN** el sistema lo rechaza sin mover stock

### Requirement: Conteo cíclico por percha
El bodeguero o administrador SHALL contar una percha escaneando sus pares, con un solo conteo abierto por percha. El conteo SHALL mostrar los pares que faltan, los de otra ubicación y los pares sin QR. Solo el Administrador SHALL aplicar las diferencias: los faltantes pasan a perdidos, los de otra ubicación se trasladan y los perdidos vuelven a sumar. Lo que no se puede aplicar SHALL quedar informado.

#### Scenario: Diferencias aplicadas
- **GIVEN** un conteo de `P-A01` donde falta un par registrado y aparece uno registrado en `P-B02`
- **WHEN** el Administrador aplica el conteo
- **THEN** el faltante queda perdido, el otro se traslada a `P-A01` y el kardex registra ambos movimientos

#### Scenario: Lectura repetida
- **WHEN** se escanea dos veces el mismo QR en un conteo
- **THEN** se cuenta una sola vez
