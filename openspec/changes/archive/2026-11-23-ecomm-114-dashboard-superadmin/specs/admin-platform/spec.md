## ADDED Requirements

### Requirement: Menú y Perspectivas del superadministrador
El menú lateral contraído SHALL mostrar solo íconos centrados, sin etiquetas de grupo. El superadministrador no SHALL ver la opción «Imágenes» de Multivendedor, que corresponde a cada almacén. «Perspectivas» SHALL mostrar Métricas, Resumen de pedidos y Últimos pedidos, cada uno en su propia fila y con el selector de fechas; solo SHALL desplazarse la página.

#### Scenario: Menú contraído
- **WHEN** el superadministrador contrae el menú lateral
- **THEN** ve los íconos de sus secciones centrados y no ve la etiqueta «Administration»

#### Scenario: Perspectivas
- **WHEN** el superadministrador abre Perspectivas
- **THEN** «Resumen de pedidos» y «Últimos pedidos» ocupan cada uno una fila completa, y la tabla no tiene una barra de desplazamiento propia
