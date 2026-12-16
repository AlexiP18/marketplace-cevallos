## ADDED Requirements

### Requirement: Rueda de fotos en el inicio
El inicio SHALL abrir con una rueda de fotos de modelos del catálogo con foto y precio, en un orden distinto en cada carga. Cada foto SHALL mostrar el nombre y el precio del modelo y enlazar a su ficha. La rueda SHALL girar sola, detenerse con el cursor o el foco encima y tener un botón para pausarla. La rueda no SHALL impedir el desplazamiento de la página. Con movimiento reducido, la rueda no SHALL girar sola.

#### Scenario: Orden nuevo en cada carga
- **GIVEN** un catálogo con varios modelos con foto
- **WHEN** el comprador recarga el inicio
- **THEN** la rueda muestra los mismos modelos en otro orden, cada uno con su nombre y su precio

#### Scenario: Desplazar la página sobre la rueda
- **WHEN** el comprador gira la rueda del ratón con el cursor sobre las fotos
- **THEN** la página se desplaza y las fotos avanzan por la rueda

### Requirement: Cinta de talleres en el inicio
Bajo el hero, el inicio SHALL mostrar una cinta con el logo y el nombre de cada taller activo, o sus iniciales si no tiene logo. Cada uno SHALL enlazar a su taller. La cinta SHALL detenerse con el cursor o el foco y tener un botón para pausarla.

#### Scenario: Taller sin logo
- **GIVEN** un taller activo sin logo
- **WHEN** el comprador ve la cinta
- **THEN** el taller aparece con sus iniciales y su nombre

### Requirement: Categorías del inicio en acordeón
«¿Qué calzado buscas?» SHALL mostrar las categorías principales como un acordeón de imágenes: cada panel con una foto de la categoría, la cantidad de modelos y el precio más bajo, y enlace a la categoría. El panel SHALL abrirse con el cursor o con el foco. Una categoría sin modelos no SHALL aparecer.

#### Scenario: Abrir una categoría con el teclado
- **WHEN** el comprador enfoca el panel «Mujer» con Tab
- **THEN** el panel se abre con su foto, sus modelos y su precio más bajo
