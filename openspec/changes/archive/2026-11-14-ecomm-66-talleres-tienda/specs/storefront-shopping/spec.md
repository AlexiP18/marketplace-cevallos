## ADDED Requirements

### Requirement: Talleres y sus productos
La tienda SHALL ofrecer un listado de los talleres activos y una página por taller con su perfil público (logo, dirección, teléfono, WhatsApp, redes y sitio web) y sus productos publicados, con los filtros, el orden y la paginación de la búsqueda. La ficha de producto SHALL indicar el taller y enlazar a su página. Los enlaces de contacto SHALL construirse solo con teléfonos y URLs `https` válidos.

#### Scenario: Conocer un taller
- **GIVEN** un taller activo con productos publicados
- **WHEN** el comprador abre su página desde el listado de talleres
- **THEN** ve su perfil y únicamente los productos de ese taller, y puede filtrarlos y ordenarlos

#### Scenario: Del producto al taller
- **WHEN** el comprador abre la ficha de un producto
- **THEN** ve el nombre del taller y un enlace a su página

#### Scenario: Taller inexistente o inactivo
- **WHEN** se abre la página de un slug inexistente o de un taller no activo
- **THEN** la tienda responde «no encontrado»
