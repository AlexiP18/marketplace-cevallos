## ADDED Requirements

### Requirement: Marca oficial e icono de la tienda
La tienda SHALL mostrar los logos oficiales de CalzArte en cabecera y pie, conservando proporciones, colores y legibilidad en ambos temas. El icono del sitio SHALL derivarse del símbolo de caja completo y las imágenes de marca SHALL tener un nombre accesible.

#### Scenario: Marca en pantalla estrecha
- **WHEN** un comprador abre la tienda en móvil o cambia de tema
- **THEN** reconoce la marca sin deformaciones ni desbordamiento horizontal y conserva los controles de navegación

#### Scenario: Icono de la tienda
- **WHEN** el navegador solicita el icono de la tienda o su imagen para pantalla de inicio
- **THEN** obtiene el símbolo de caja en un formato compatible sin recortes
