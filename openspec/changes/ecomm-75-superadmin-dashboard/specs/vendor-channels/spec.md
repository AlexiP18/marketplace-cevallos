## MODIFIED Requirements

### Requirement: Alcance del dashboard del superadministrador
El dashboard del superadministrador SHALL mostrar la gestión de vendedores o almacenistas, instituciones financieras, clientes, estadísticas y «Perspectivas» con los datos generales de la tienda. Las secciones de usuarios de almacén, cobros, catálogo, marketing, etiquetas y operaciones de bodega SHALL quedar fuera de su vista, incluso al abrir sus rutas directamente. Al entrar, el dashboard SHALL abrir la página de bienvenida de cada rol una sola vez, sin impedir volver después a «Perspectivas». Esta presentación SHALL conservar las secciones disponibles para usuarios vendedores según sus permisos.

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
