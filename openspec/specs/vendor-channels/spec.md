# Fundamento multivendedor: vendedores y canales

## Purpose
Definir cómo se relacionan los vendedores, canales, cuentas y perfiles en esta instalación de Vendure.

## Requirements

### Requirement: Alcance del dashboard del superadministrador
El dashboard del superadministrador SHALL mostrar vendedores o almacenistas, instituciones financieras, clientes, estadísticas y «Perspectivas» con datos generales. Usuarios de almacén, cobros, catálogo, marketing, etiquetas y bodega SHALL quedar fuera de su vista, incluso por ruta directa. Al entrar SHALL abrir la página de bienvenida de cada rol una sola vez, sin impedir volver a «Perspectivas». Los vendedores SHALL conservar sus secciones según sus permisos.

#### Scenario: Acceso al catálogo
- **GIVEN** un superadministrador autenticado en cualquier canal
- **WHEN** intenta abrir el catálogo en el dashboard
- **THEN** se muestra que la sección corresponde a los almacenes

#### Scenario: Gestión del catálogo por el vendedor
- **GIVEN** un vendedor con permisos de catálogo
- **WHEN** abre su dashboard
- **THEN** puede acceder a las secciones que corresponden a sus permisos

#### Scenario: Perspectivas después de entrar
- **GIVEN** un superadministrador que inició sesión y llegó a «Vendedores»
- **WHEN** abre «Perspectivas»
- **THEN** ve las métricas y los pedidos generales de la tienda, y la página no lo devuelve a «Vendedores»

#### Scenario: Cobros del almacén
- **GIVEN** un superadministrador autenticado
- **WHEN** revisa el menú de Multivendedor
- **THEN** no aparece «Cobros», que corresponde a cada almacén

### Requirement: Identidad comercial y canal
El registro de un vendedor SHALL crear un `Seller` de Vendure y un `Channel` asociado a ese vendedor, con código y token derivados del slug del negocio.

#### Scenario: Alta de un negocio
- **GIVEN** un negocio nuevo con slug `calzados-andes`
- **WHEN** se completa su registro
- **THEN** existe un Seller y un Channel asociado cuyo código y token son `calzados-andes`

### Requirement: Identificador único de canal
El registro SHALL rechazar un slug ya utilizado por un perfil o por el código o token de otro canal.

#### Scenario: Slug ocupado
- **GIVEN** un canal con código `calzados-andes`
- **WHEN** se intenta registrar otro negocio con ese slug
- **THEN** el alta se rechaza antes de crear otro vendedor

### Requirement: Configuración inicial del canal
El canal nuevo SHALL tomar el idioma y la moneda por defecto configurados para el plugin o, en su ausencia, los del canal predeterminado; SHALL tomar de ese canal la configuración tributaria y las zonas tributaria y de envío iniciales.

#### Scenario: Valores heredados
- **GIVEN** un canal predeterminado en español y USD sin opciones de idioma o moneda del plugin
- **WHEN** se registra un vendedor
- **THEN** su nuevo canal inicia con español y USD y la configuración tributaria y de zonas del canal predeterminado

### Requirement: Acceso administrativo acotado al canal
El registro SHALL crear un rol con permisos de vendedor asociado únicamente al nuevo canal y SHALL asignarlo a la nueva cuenta administradora.

#### Scenario: Cuenta del vendedor
- **GIVEN** un vendedor recién registrado
- **WHEN** se consulta el rol de su administrador
- **THEN** el rol está asociado al canal creado para ese vendedor

### Requirement: Perfil ampliado del vendedor
El sistema SHALL guardar un `SellerProfile` que relacione el Seller, el Channel y la cuenta administradora con los datos comerciales, tributarios, de contacto y cobro del negocio.

#### Scenario: Consulta desde el administrador
- **GIVEN** un vendedor registrado
- **WHEN** un administrador autorizado abre su perfil
- **THEN** puede identificar el Seller, el Channel y la cuenta asociados junto a los datos del negocio

### Requirement: Estado inicial según origen del alta
El alta iniciada por un superadministrador SHALL dejar el perfil activo; el registro público SHALL dejarlo pendiente de aprobación salvo que esté habilitada la aprobación automática.

#### Scenario: Alta desde el panel
- **GIVEN** un superadministrador en el formulario de vendedores
- **WHEN** registra un negocio válido
- **THEN** el perfil resultante queda activo

#### Scenario: Alta pública sin aprobación automática
- **GIVEN** la aprobación automática deshabilitada
- **WHEN** un negocio se registra por la API pública
- **THEN** su perfil queda pendiente de aprobación

### Requirement: Directorio público de vendedores activos
La consulta pública del directorio SHALL listar únicamente perfiles con estado activo. La consulta pública por slug y el taller asociado a un producto SHALL responder solo con perfiles activos; un perfil pendiente, rechazado o suspendido no SHALL exponer su dirección ni su contacto.

#### Scenario: Directorio con perfiles pendientes
- **GIVEN** un perfil activo y otro pendiente
- **WHEN** se consulta el directorio público
- **THEN** solo aparece el perfil activo

#### Scenario: Perfil suspendido por slug
- **GIVEN** un taller suspendido
- **WHEN** se consulta su perfil público por slug o el taller de uno de sus productos
- **THEN** la respuesta es vacía y no incluye su dirección ni su teléfono

### Requirement: Alcance de datos del canal
Los informes de estadísticas y las plantillas de etiquetas SHALL consultar los datos del canal activo, de manera que el canal creado para un vendedor sirva como ámbito de esas capacidades.

#### Scenario: Informe de un vendedor
- **GIVEN** dos canales con pedidos y variantes distintos
- **WHEN** un administrador autorizado consulta estadísticas en el canal de un vendedor
- **THEN** el informe no incorpora los pedidos ni el catálogo del otro canal

### Requirement: Vendedores y canales visibles para un almacén
Las consultas administrativas de canales y vendedores SHALL responder a un usuario que no es superadministrador solo con los canales en los que tiene permisos y los vendedores de esos canales, aunque envíe otros filtros. El dashboard del almacén no SHALL mostrar las secciones de configuración de vendedores ni de canales, ni siquiera al abrir sus rutas directamente. El superadministrador SHALL conservar la consulta completa.

#### Scenario: Listado desde un almacén
- **GIVEN** un administrador del almacén Nike y otros cinco canales con sus vendedores
- **WHEN** consulta los canales o vendedores, incluso con un filtro `OR` por otro canal
- **THEN** solo obtiene el canal y el vendedor de Nike

#### Scenario: Detalle de otro almacén
- **GIVEN** un administrador del almacén Nike
- **WHEN** consulta el canal o el vendedor de otro almacén por su id
- **THEN** la respuesta es vacía

#### Scenario: Ruta de canales en el dashboard
- **GIVEN** un administrador de almacén autenticado en el dashboard
- **WHEN** abre la configuración de canales o vendedores
- **THEN** el menú no muestra esas secciones y la ruta indica que no está disponible

## Known limitations

- Crear un vendedor no asigna productos existentes a su canal ni divide pedidos entre vendedores.
- Aprobar, rechazar o suspender un perfil modifica su estado; estas acciones no desactivan automáticamente el Channel ni la cuenta administradora vinculada.
