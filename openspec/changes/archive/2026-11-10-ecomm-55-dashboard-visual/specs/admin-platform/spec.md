## ADDED Requirements

### Requirement: Presentación coherente de la gestión
La administración SHALL emplear superficies cálidas, acentos de marca terracota y una navegación diferenciada en modo claro y oscuro. El acceso, formularios, tablas y estadísticas SHALL mantener jerarquía legible, foco visible, estados de error/desactivado distinguibles y navegación utilizable en pantallas estrechas. Las tablas extensas SHALL poder desplazarse sin ampliar horizontalmente toda la página. El tema no SHALL modificar autorizaciones ni secciones visibles por rol.

#### Scenario: Gestión en pantalla estrecha
- **WHEN** un usuario abre una sección administrativa con tablas, filtros o pestañas en una pantalla estrecha
- **THEN** los controles se adaptan o desplazan dentro de su sección y la página conserva navegación y acciones accesibles sin desbordamiento global

#### Scenario: Cambio de tema
- **WHEN** el usuario cambia entre claro y oscuro en la administración
- **THEN** tarjetas, cabecera, controles y gráficos usan el tema seleccionado, conservando textos, foco y estados legibles
