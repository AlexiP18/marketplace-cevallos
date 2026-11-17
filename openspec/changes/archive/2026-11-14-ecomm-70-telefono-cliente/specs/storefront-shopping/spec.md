## ADDED Requirements

### Requirement: Teléfono del cliente con formato de Ecuador
El teléfono del cliente SHALL ser opcional. Si se indica al registrarse o al actualizar la cuenta, SHALL ser un celular de Ecuador de 10 dígitos que empiece con `09`, y el servidor SHALL guardarlo con el formato `09X XXX XXXX`. El formulario de registro SHALL formatear el número mientras se escribe.

#### Scenario: Celular válido
- **GIVEN** un visitante en el registro de clientes
- **WHEN** escribe `0962646958` y crea la cuenta
- **THEN** el campo muestra `096 264 6958` y el cliente queda guardado con ese teléfono

#### Scenario: Número inválido
- **GIVEN** un registro con el teléfono `+1 (555) 000-0000` o con menos de 10 dígitos
- **WHEN** se envía desde la tienda o directamente a la API
- **THEN** se rechaza con un mensaje que indica el formato `096 264 6958` y no se crea la cuenta

#### Scenario: Sin teléfono
- **WHEN** el visitante deja el teléfono vacío
- **THEN** la cuenta se crea sin teléfono
