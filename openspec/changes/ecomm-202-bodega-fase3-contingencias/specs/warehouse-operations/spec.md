## ADDED Requirements

### Requirement: Ajuste con código de motivo
El ajuste de stock por cantidad SHALL exigir un código de motivo: diferencia de conteo, deterioro, error de registro, muestra u otro. Además SHALL exigir una nota de al menos 8 caracteres, o 15 si el motivo es «otro». El kardex SHALL mostrar el código junto a la nota.

#### Scenario: Ajuste sin motivo
- **WHEN** el Administrador registra un ajuste sin elegir el motivo
- **THEN** el sistema lo rechaza sin mover stock

#### Scenario: Ajuste por diferencia de conteo
- **WHEN** el Administrador ajusta +1 par con el motivo «diferencia de conteo»
- **THEN** el kardex muestra el movimiento con ese motivo y su nota

### Requirement: Notas del kardex protegidas
Una nota del kardex SHALL completarse una sola vez, en la misma operación que crea su movimiento. Después SHALL NOT modificarse ni borrarse.

#### Scenario: Cambio posterior de una nota
- **WHEN** se intenta cambiar o borrar la nota de un ajuste ya registrado
- **THEN** la base de datos lo rechaza

### Requirement: Lector USB en las pantallas de bodega
Cada lector con cámara de bodega SHALL ofrecer también un campo para el lector USB o el teclado, cuyo Enter usa el código leído sin enviar el formulario de la pantalla. Las pantallas que ya tienen su propio campo de lectura SHALL conservarlo.

#### Scenario: Trasladar con lector USB
- **WHEN** el bodeguero lee con el lector USB la etiqueta de una caja en «Trasladar entre perchas»
- **THEN** la variante queda elegida como si la hubiera leído con la cámara
