## ADDED Requirements

### Requirement: Dirección de envío por calles
El formulario de dirección del checkout SHALL pedir la calle principal (obligatoria), el número y la calle secundaria en campos separados, y SHALL guardarlos en una sola línea con el formato «principal número y secundaria». Al volver a mostrar una dirección guardada con ese formato, SHALL separarla en los mismos campos.

#### Scenario: Dirección con intersección
- **WHEN** el comprador escribe «Av. Amazonas», «N34-12» y «Av. República»
- **THEN** la dirección se guarda como «Av. Amazonas N34-12 y Av. República»

#### Scenario: Sin calle principal
- **WHEN** el comprador guarda la dirección sin calle principal
- **THEN** el campo muestra «La calle es obligatoria» y la dirección no se guarda

### Requirement: Comprobante con campos obligatorios y datos de la cuenta para copiar
En el paso «Pago», el comprobante SHALL mostrar el archivo, la referencia y la entidad emisora como obligatorios, y cada error SHALL aparecer junto a su campo. La cuenta bancaria del taller SHALL ofrecer «Copiar todo» con sus datos, el importe y el código del pedido. El aviso de comprobantes enviados a todos los talleres SHALL aparecer solo con varios talleres. Al abrir el paso «Pago», la revisión SHALL quedar marcada como completada.

#### Scenario: Comprobante sin referencia
- **GIVEN** un comprobante adjunto sin número de referencia
- **WHEN** el comprador pulsa «Enviar comprobante»
- **THEN** el campo de referencia muestra su error, recibe el foco y no se envía nada

#### Scenario: Copiar la cuenta
- **WHEN** el comprador pulsa «Copiar todo» en la transferencia de Wonderland
- **THEN** copia banco, tipo y número de cuenta, titular, importe y código del pedido en líneas separadas
