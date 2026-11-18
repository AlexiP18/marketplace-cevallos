## ADDED Requirements

### Requirement: Uso del dashboard en el celular
En pantallas de menos de 768 px, el dashboard del taller SHALL mostrar los campos de formulario con letra de al menos 16 px y los selectores con la flecha en la misma línea. Por defecto, las listas de productos y pedidos SHALL mostrar primero el nombre del producto y el código, cliente, estado y total del pedido, respetando el orden que cada usuario haya guardado. El kardex SHALL leerse sin desplazamiento lateral.

#### Scenario: Taller nuevo en un iPhone
- **GIVEN** un usuario de taller sin preferencias de columnas guardadas
- **WHEN** abre Productos en una pantalla de 390 px
- **THEN** ve la foto y el nombre de cada producto sin desplazar la tabla

#### Scenario: Escribir en un formulario
- **WHEN** el usuario toca un campo de Mi almacén en un iPhone
- **THEN** la pantalla no se amplía, porque la letra mide 16 px
