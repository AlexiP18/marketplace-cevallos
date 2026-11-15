## ADDED Requirements

### Requirement: Página del taller personalizada
La página de un taller SHALL aplicar el fondo, los colores y la información que el taller configuró, con texto de contraste suficiente sobre el fondo. SHALL mostrar solo los datos de contacto que el taller decidió publicar. El listado de talleres SHALL mostrar el fondo y el lema de cada uno. Un taller sin personalización SHALL verse con el diseño por defecto. La tienda SHALL descartar un fondo que no sea un degradado, un color o un patrón SVG en `data:`.

#### Scenario: Taller personalizado
- **GIVEN** un taller activo con fondo degradado, colores, lema, descripción y horario
- **WHEN** el comprador abre su página
- **THEN** la cabecera muestra ese fondo y los colores, junto con el lema, la descripción y el horario

#### Scenario: Contactos ocultos
- **GIVEN** un taller que ocultó sus redes sociales
- **WHEN** el comprador abre su página
- **THEN** ve el teléfono y WhatsApp, pero no los enlaces a redes ni al sitio web

#### Scenario: Taller sin personalización
- **GIVEN** un taller que nunca configuró su página
- **WHEN** el comprador abre su página
- **THEN** se muestra el diseño por defecto con todos sus datos de contacto válidos
