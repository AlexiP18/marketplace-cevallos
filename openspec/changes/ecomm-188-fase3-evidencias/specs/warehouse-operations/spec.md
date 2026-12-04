## ADDED Requirements

### Requirement: Cancelación fuera de Bodega por percha
Cuando un pedido o parte de él se cancela fuera de Bodega, por ejemplo con `cancelOrder` de la Admin API, Vendure SHALL liberar cada par de la percha donde sigue reservado para esa línea, según el saldo neto de asignaciones menos liberaciones y ventas. Después de cada cancelación, cada percha SHALL cumplir `stockOnHand >= stockAllocated >= 0`, y sus saldos SHALL coincidir con la suma de sus movimientos en el kardex.

#### Scenario: Cancelación en dos pasos de un pedido repartido en dos perchas
- **GIVEN** un pedido de 3 pares reservado con 2 pares en la percha A y 1 en la percha B
- **WHEN** un administrador cancela 1 par por la Admin API y después cancela el resto del pedido
- **THEN** la percha A y la percha B quedan con 0 pares reservados, ninguna percha queda con saldo reservado negativo y el kardex cuadra en las dos

### Requirement: Saldo del kardex con ventas
El saldo físico y reservado que muestra el kardex en cada asiento SHALL restar las ventas aunque Vendure las guarde con cantidad negativa. Cada asiento de liberación, venta o cancelación SHALL registrar la cantidad de su percha, no la de toda la línea.

#### Scenario: Saldo del kardex antes de una venta
- **GIVEN** una percha con un ingreso de 4 pares y, después, una venta de 1 par
- **WHEN** el administrador consulta el kardex
- **THEN** el asiento del ingreso muestra un saldo físico de 4 y el de la venta, un saldo de 3
