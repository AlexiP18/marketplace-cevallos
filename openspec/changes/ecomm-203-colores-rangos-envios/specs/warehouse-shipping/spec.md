## ADDED Requirements

### Requirement: Datos de contacto y servicio de las operadoras
Una operadora de courier SHALL guardarse con un servicio elegido de una lista (u «Otro» escrito) y con el teléfono fijo o el celular. Los teléfonos SHALL tener formato de Ecuador: fijo `0X XXX XXXX`, celular y WhatsApp `09X XXX XXXX`. El servidor SHALL rechazar datos que no cumplan.

#### Scenario: Operadora sin teléfono
- **WHEN** el superadministrador guarda una operadora de courier sin fijo ni celular
- **THEN** el guardado se rechaza con «Escribe el teléfono fijo o el celular de la operadora.»

### Requirement: Envíos del superadministrador
Las tarifas SHALL editarse con contadores numéricos y la entrega con una lista que incluye «Otro». La calculadora del superadministrador SHALL calcular solo por peso, con origen en un cantón de Tungurahua, sin consultar productos. El superadministrador no SHALL ver la pestaña «Entrega propia». Las operadoras y las cooperativas SHALL poder buscarse por nombre.

#### Scenario: Calculadora del superadministrador
- **WHEN** el superadministrador abre la calculadora
- **THEN** la provincia de origen es Tungurahua, elige solo el cantón y calcula con el peso del paquete
