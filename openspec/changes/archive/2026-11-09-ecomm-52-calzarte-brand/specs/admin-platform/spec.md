## MODIFIED Requirements

### Requirement: Identidad visual de la administración
El dashboard SHALL usar la identidad visual de CalzArte, marketplace de Cevallos en el acceso, cabecera, navegación, tablas y estadísticas, con superficies y textos legibles en los modos claro y oscuro. La personalización SHALL conservar los controles de teclado, estados desactivados, mensajes de error y restricciones de navegación existentes.

#### Scenario: Cambio de apariencia
- **GIVEN** un usuario autenticado con acceso al dashboard
- **WHEN** cambia entre los modos claro y oscuro
- **THEN** los controles, tarjetas y gráficos utilizan los colores del modo seleccionado y siguen siendo legibles

#### Scenario: Navegación según el rol
- **GIVEN** un superadministrador o un usuario de almacén
- **WHEN** usa el dashboard personalizado en escritorio o móvil
- **THEN** conserva únicamente las secciones autorizadas para su rol y canal, sin que el tema habilite menús o selectores restringidos

#### Scenario: Logos oficiales del administrador
- **WHEN** un usuario abre el acceso o la cabecera administrativa
- **THEN** ve la variante oficial adecuada de CalzArte y el icono de caja del sitio, con proporciones y legibilidad conservadas y sin sustituir logos de negocios
