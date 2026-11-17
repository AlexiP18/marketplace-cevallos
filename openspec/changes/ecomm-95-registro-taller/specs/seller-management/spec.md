## MODIFIED Requirements

### Requirement: Validación de contacto y enlaces
El formulario SHALL validar correo, números móviles ecuatorianos y redes sociales en el paso donde se escriben; los campos de celular SHALL limitarse a diez dígitos. Instagram, Facebook y TikTok SHALL aceptar el usuario (@tutienda) o el enlace con o sin https de su propia red, y el servidor SHALL guardar el enlace completo. Llegar al último paso MUST NOT enviar el formulario.

#### Scenario: Celular excesivo
- **GIVEN** un campo de celular del formulario
- **WHEN** se introducen más de diez dígitos
- **THEN** el formulario impide conservar un valor de más de diez dígitos

#### Scenario: Enlace de red social inválido
- **GIVEN** un enlace de red social informado
- **WHEN** no es un usuario válido ni una URL HTTP o HTTPS de su red
- **THEN** se indica el error en su campo antes de crear al vendedor

#### Scenario: Usuario con arroba
- **WHEN** el taller escribe «@calzados.andes» en Instagram y registra
- **THEN** se guarda `https://www.instagram.com/calzados.andes`

#### Scenario: Llegar al paso de pagos
- **WHEN** el taller pulsa «Siguiente» en el paso 3
- **THEN** ve el paso de pagos sin mensajes de error

### Requirement: Billeteras digitales del taller
El administrador del taller o el superadministrador SHALL configurar billeteras de una lista fija que incluye DeUna y Peigo, una configuración por billetera, con un QR del canal del taller, un enlace de pago `https`, o ambos. El registro de vendedores SHALL permitir declarar DeUna y Peigo como modalidades; declararlas no habilita el cobro: aceptar billetera digital SHALL deducirse de tener al menos una billetera configurada.

#### Scenario: QR de una billetera no admitida
- **WHEN** se intenta registrar un QR para una billetera fuera de la lista o con un archivo que no es imagen
- **THEN** el servidor rechaza el cambio sin modificar las billeteras existentes

#### Scenario: Solo enlace de pago
- **WHEN** el taller guarda DeUna con el enlace `https://pagar.deuna.app/cobro/123` y sin QR
- **THEN** la billetera queda configurada y se ofrece al comprador con ese enlace

#### Scenario: Enlace inseguro
- **WHEN** el enlace usa `http`, otro esquema, o incluye usuario y contraseña
- **THEN** el servidor rechaza el cambio sin modificar las billeteras existentes

#### Scenario: Billetera vacía
- **WHEN** se envía una billetera sin QR ni enlace
- **THEN** el servidor rechaza el cambio con el motivo

#### Scenario: Declarar billeteras en el registro
- **WHEN** el taller elige solo DeUna y Peigo como modalidades y registra
- **THEN** el registro se acepta, el resumen y el dashboard muestran DeUna y Peigo, y el comprador no las ve hasta que se configuren en «Cobros»

## ADDED Requirements

### Requirement: Cuenta secundaria completa
Si el taller agrega una cuenta bancaria secundaria en el registro público, la tienda SHALL exigir institución de la lista, número, nombre del titular y una cédula o RUC válida, y SHALL enviarla con el registro. La tienda MUST NOT descartarla en silencio.

#### Scenario: Cuenta secundaria incompleta
- **GIVEN** la cuenta secundaria marcada y vacía
- **WHEN** el taller pulsa «Completar registro»
- **THEN** ve el error de cada campo de la cuenta secundaria y no se registra
