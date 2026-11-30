## ADDED Requirements

### Requirement: Propiedades de la etiqueta en una fila y lienzo estable
«Propiedades de la etiqueta» (nombre, ancho, alto, margen y cruces de corte) SHALL ir arriba del lienzo, en una sola fila que se acomoda al ancho. Elegir un producto en «Generar etiquetas» no SHALL cambiar el tamaño del lienzo ni el de la página. El aviso de logo faltante SHALL indicar «Multivendedor → Mi almacén».

#### Scenario: Producto con muchas tallas
- **WHEN** el almacenista elige un producto con 14 tallas para generar etiquetas
- **THEN** la tabla de cantidades se desplaza dentro de su bloque y el lienzo conserva su tamaño

## REMOVED Requirements

### Requirement: Propiedades de la etiqueta junto a las del área
**Reason**: ECOMM-158 sube «Propiedades de la etiqueta» arriba del lienzo, en una sola fila.
**Migration**: La reemplaza «Propiedades de la etiqueta en una fila y lienzo estable».
