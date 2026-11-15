## ADDED Requirements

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
