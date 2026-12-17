## ADDED Requirements

### Requirement: Recorridos guiados del dashboard del almacén
El dashboard del almacén SHALL ofrecer recorridos guiados que resaltan, paso a paso, elementos reales de la página con un globo de texto, progreso, «Anterior» y «Siguiente». Un paso interactivo SHALL avanzar cuando la persona pulsa el elemento resaltado. Un elemento que no está a la vista SHALL saltarse. Los recorridos SHALL NOT mostrarse al superadministrador.

#### Scenario: Recorrido de una página la primera vez
- **GIVEN** un almacenista que nunca hizo el recorrido de «Recepción y perchas»
- **WHEN** entra a Recepción y perchas
- **THEN** un aviso le ofrece «Ver recorrido», y el recorrido resalta primero «Perchas y ubicaciones»

#### Scenario: Paso interactivo
- **GIVEN** el recorrido «Crear un producto» en el paso «Combinaciones de color»
- **WHEN** el almacenista pulsa «Agregar color»
- **THEN** se crea la combinación y el recorrido pasa a «Color primario»

#### Scenario: Recorrido cerrado
- **WHEN** el almacenista cierra un recorrido antes de terminarlo
- **THEN** no se le vuelve a ofrecer solo, y puede abrirlo desde «Recorridos» en la barra superior

#### Scenario: Superadministrador
- **WHEN** el superadministrador entra al dashboard
- **THEN** no ve el menú «Recorridos» ni los avisos de recorrido

#### Scenario: Desde la guía de bienvenida
- **WHEN** el dueño pulsa «Mostrarme cómo» en el paso «Revisa los datos de tu almacén»
- **THEN** la guía se cierra, el dashboard abre Mi almacén y empieza su recorrido
