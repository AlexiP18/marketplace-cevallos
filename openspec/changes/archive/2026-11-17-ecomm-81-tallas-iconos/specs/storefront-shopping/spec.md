## ADDED Requirements

### Requirement: Tallas de selección múltiple
En «Características del calzado», la talla SHALL elegirse con bloques de números, y SHALL poder marcarse más de uno. Cada bloque marcado SHALL distinguirse a simple vista y quedar anunciado como presionado.

#### Scenario: Marcar y desmarcar tallas
- **WHEN** el comprador marca 38 y 40 y luego desmarca 38
- **THEN** primero ve el calzado con talla 38 o 40 y después solo el de talla 40, sin perder los demás filtros

### Requirement: Íconos en filtros y navegación
Los títulos de Talla, Color, Capellada y Suela SHALL llevar su ícono. Catálogo, Hombre, Mujer, Niños, Infantil y Talleres SHALL llevar su ícono en la barra y en el menú del celular. Los íconos SHALL ser decorativos para el lector de pantalla.

#### Scenario: Navegación en el celular
- **WHEN** el comprador abre el menú en una pantalla de 390 px
- **THEN** cada categoría aparece con su ícono y su nombre, sin desplazamiento horizontal
