## ADDED Requirements

### Requirement: Ficha bajo el encabezado y ayuda de tallas del modelo
En escritorio, la galería de la ficha SHALL fijarse justo bajo el encabezado visible y SHALL subir con él cuando la barra de menús se esconde. El modal «Mide tu pie» SHALL tener una cabecera fija (ícono, título y cerrar) y un pie fijo (consejo, cerrar y elegir número), con el contenido desplazable entre ellos. En la ficha, su tabla SHALL indicar en cada número si el modelo lo tiene disponible, agotado o no se fabrica.

#### Scenario: Bajar por la ficha
- **WHEN** el comprador baja por la ficha y la barra de menús se esconde
- **THEN** la galería queda pegada bajo la fila del buscador, sin hueco encima

#### Scenario: Tallas del modelo en el modal
- **GIVEN** un modelo que se fabrica del 38 al 42, con el 40 agotado en el color elegido
- **WHEN** el comprador abre «Mide tu pie»
- **THEN** el 38, 39, 41 y 42 aparecen como disponibles, el 40 como agotado y los demás números como «No se fabrica»; el título y el botón de cerrar siguen visibles al desplazarse

### Requirement: Contacto del taller en texto
La cabecera de la página de un taller SHALL mostrar en texto el teléfono y el correo publicados, además de los botones de contacto.

#### Scenario: Taller con teléfono y correo
- **GIVEN** un taller que no ocultó su teléfono ni su correo
- **WHEN** el comprador abre su página
- **THEN** ve el número y el correo escritos, que abren la llamada y el correo, y debajo los botones de contacto
