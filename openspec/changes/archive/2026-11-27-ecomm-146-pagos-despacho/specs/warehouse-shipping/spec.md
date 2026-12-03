## MODIFIED Requirements

### Requirement: Transportistas y tarifas de cada almacén
El marketplace SHALL tener una lista de transportistas del tipo operadora de courier, cooperativa de bus o entrega propia del taller, con logo, contacto y tarifas por zona: precio base hasta un peso incluido, valor por kg adicional y plazo. Solo el superadministrador SHALL agregarlos y editar sus datos y tarifas. Cada almacén SHALL elegir cuáles ofrece y solo SHALL editar el costo de su entrega propia.

#### Scenario: Copiar desde la lista base
- **WHEN** un almacén ofrece Servientrega de la lista
- **THEN** el checkout la ofrece con la tarifa de la lista, que solo el superadministrador cambia

#### Scenario: Almacén intenta cambiar una tarifa
- **WHEN** un almacén intenta guardar un transportista o cambiar la tarifa de Servientrega
- **THEN** el servidor lo rechaza y la lista no cambia

#### Scenario: Entrega propia
- **WHEN** un almacén cambia el costo local de su entrega propia a $1,50
- **THEN** el checkout cobra $1,50 por la entrega propia de ese almacén, y los demás conservan el costo de la lista

#### Scenario: Envíos del almacén
- **WHEN** el administrador de un almacén abre Multivendedor → Envíos
- **THEN** ve la lista de transportistas con los que ofrece, sin errores, aunque la lista base tenga transportistas inactivos
