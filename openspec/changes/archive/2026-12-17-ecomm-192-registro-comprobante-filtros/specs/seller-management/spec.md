## MODIFIED Requirements

### Requirement: Slug derivado del negocio
El formulario SHALL generar el identificador URL (slug) desde el nombre comercial y SHALL recalcularlo completo con cada cambio del nombre: al escribirlo, editarlo en medio, pegarlo o borrarlo. Si el solicitante escribe otro identificador a mano, el formulario SHALL respetarlo hasta que lo vacíe; vacío, SHALL volver a seguir al nombre.

#### Scenario: Cambio del nombre
- **GIVEN** la primera fase abierta con «Calzados Andes» y el identificador «calzados-andes»
- **WHEN** el solicitante escribe «Los » en medio del nombre
- **THEN** el identificador muestra «calzados-los-andes»

#### Scenario: Nombre borrado
- **WHEN** el solicitante borra el nombre comercial
- **THEN** el identificador queda vacío

#### Scenario: Identificador escrito a mano
- **GIVEN** el identificador cambiado a mano a «mi-taller»
- **WHEN** el solicitante cambia el nombre comercial
- **THEN** el identificador sigue en «mi-taller»

## ADDED Requirements

### Requirement: Errores del registro a la vista
Al pulsar «Completar registro de almacenista» con campos inválidos, el registro SHALL mostrar un aviso en la esquina superior derecha con cada campo que falla, su paso y su mensaje, y SHALL llevar la pantalla al paso y al primer campo con error, que recibe el foco. Cada error del aviso SHALL llevar a su campo. Un error del servidor sobre un campo SHALL marcar ese campo y llevar a él.

#### Scenario: Error en un paso anterior
- **GIVEN** el RUC inválido en el paso 2
- **WHEN** el solicitante pulsa «Completar registro de almacenista» en el paso 4
- **THEN** ve arriba a la derecha «Revisa 1 campo antes de completar el registro» con «Paso 2 · Registro Único de Contribuyentes (RUC)», y la pantalla muestra el paso 2 con el foco en el RUC

#### Scenario: Identificador en uso
- **WHEN** el servidor responde que el identificador URL ya está en uso
- **THEN** el campo del identificador, en el paso 1, muestra ese mensaje y recibe el foco

### Requirement: Espera tras el límite de intentos del registro
Cuando la API rechaza el registro por el límite de intentos, el formulario SHALL indicar los minutos de espera, SHALL mostrar en el botón de envío una cuenta regresiva y MUST NOT enviar hasta que termine. Los datos del formulario SHALL conservarse.

#### Scenario: Cuarto intento en una hora
- **GIVEN** tres intentos de registro con el mismo correo en la última hora
- **WHEN** el solicitante vuelve a enviar
- **THEN** ve «Demasiados intentos de registro» con los minutos que faltan, el botón dice «Reintentar en» con el tiempo restante y sus datos siguen en el formulario
