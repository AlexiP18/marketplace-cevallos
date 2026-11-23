## ADDED Requirements

### Requirement: Opciones sin existencias desactivadas en la ficha
En la ficha del producto, una opción SHALL mostrarse desactivada, con la etiqueta «Agotado», cuando ninguna variante con existencias la combine con lo ya elegido en las demás características. Lo elegido en su propia característica no SHALL contar. La ficha SHALL ofrecer limpiar la selección. Las existencias las SHALL validar el backend al añadir al carrito.

#### Scenario: Talla agotada en todos los colores
- **GIVEN** un zapato cuya talla 43 no tiene existencias en ninguna variante
- **WHEN** el comprador abre la ficha
- **THEN** la talla 43 aparece desactivada con la etiqueta «Agotado» y no se puede elegir

#### Scenario: Talla agotada en el color elegido
- **GIVEN** un zapato con existencias de la talla 40 en gris y sin existencias en café
- **WHEN** el comprador elige el color café
- **THEN** la talla 40 aparece desactivada, y las demás tallas con existencias en café siguen disponibles

#### Scenario: Limpiar la selección
- **GIVEN** un comprador que eligió talla y color, y otras opciones quedaron desactivadas por esa combinación
- **WHEN** pulsa «Limpiar selección»
- **THEN** se quitan las opciones elegidas y vuelven a habilitarse todas las opciones con existencias
