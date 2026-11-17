## MODIFIED Requirements

### Requirement: Teléfono del cliente con formato de Ecuador
El teléfono del cliente SHALL ser obligatorio al registrarse y no SHALL poder borrarse al actualizar la cuenta. SHALL ser un celular de Ecuador de 10 dígitos que empiece con `09`, y el servidor SHALL guardarlo con el formato `09X XXX XXXX`. El registro y «Mi cuenta» SHALL formatear el número mientras se escribe.

#### Scenario: Celular válido
- **GIVEN** un visitante en el registro de clientes
- **WHEN** escribe `0962646958` y crea la cuenta
- **THEN** el campo muestra `096 264 6958` y el cliente queda guardado con ese teléfono

#### Scenario: Número inválido
- **GIVEN** un registro con el teléfono `+1 (555) 000-0000` o con menos de 10 dígitos
- **WHEN** se envía desde la tienda o directamente a la API
- **THEN** se rechaza con un mensaje que indica el formato `096 264 6958` y no se crea la cuenta

#### Scenario: Sin teléfono
- **WHEN** el visitante deja el teléfono vacío al registrarse, o un cliente intenta borrarlo de su cuenta
- **THEN** se rechaza con el mensaje de que el celular es obligatorio

## ADDED Requirements

### Requirement: Cédula o RUC del cliente
El cliente SHALL poder indicar su cédula (10 dígitos) o RUC (13 dígitos) al registrarse y en «Mi cuenta». El campo SHALL ser opcional. Si se indica, la tienda y el servidor SHALL validar la provincia, el tercer dígito y el dígito verificador, y el servidor SHALL guardarlo sin espacios, puntos ni guiones.

#### Scenario: Cédula válida con guiones
- **WHEN** el cliente guarda `17-1003406-5`
- **THEN** queda guardada como `1710034065`

#### Scenario: Dígito verificador incorrecto
- **WHEN** el cliente envía `1710034064` desde la tienda o directamente a la API
- **THEN** se rechaza con el motivo y no se guarda

### Requirement: Identificación para comprar al por mayor
Agregar curvas del catálogo Mayorista B2B SHALL exigir una cédula o RUC válidos, y el servidor SHALL rechazarlo sin ella. Confirmar un carrito con curvas mayoristas SHALL exigir la identificación. La compra al detal no SHALL pedirla.

#### Scenario: Sin identificación en el catálogo mayorista
- **GIVEN** un cliente sin cédula ni RUC con una curva de 6 pares armada
- **WHEN** pulsa «Añadir curva»
- **THEN** la tarjeta le pide la cédula o el RUC, la guarda en su cuenta y agrega la misma curva

#### Scenario: Carrito al detal
- **GIVEN** un cliente sin cédula ni RUC con solo pares al detal en el carrito
- **WHEN** confirma el carrito
- **THEN** no se le pide la identificación

#### Scenario: Identificación borrada después de agregar curvas
- **GIVEN** un carrito con curvas mayoristas
- **WHEN** el cliente borra su identificación e intenta confirmar el carrito
- **THEN** la confirmación se rechaza hasta que vuelva a registrarla
