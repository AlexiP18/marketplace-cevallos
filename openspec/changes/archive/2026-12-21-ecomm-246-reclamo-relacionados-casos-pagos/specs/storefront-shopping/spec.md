## ADDED Requirements

### Requirement: Modal del reclamo con cabecera y pie fijos
El modal «Reclamo a un taller» no SHALL pasar del alto ni del ancho de la pantalla. El título y los botones SHALL quedar fijos y solo el cuerpo SHALL desplazarse en vertical. Un error al enviar SHALL verse sin desplazar el cuerpo.

#### Scenario: Celular en horizontal
- **GIVEN** una pantalla de 594 × 382 px
- **WHEN** el cliente abre «Presentar un reclamo»
- **THEN** ve el título y los botones «Cancelar» y «Enviar reclamo», y desplaza el cuerpo para llegar a los demás campos

### Requirement: Productos relacionados debajo del producto
La ficha SHALL mostrar «Productos relacionados» justo debajo del producto, con hasta 12 modelos en un carrusel y sin el producto de la página. SHALL partir de su categoría más específica y, con menos de 4, completarse con la que la contiene. La categoría general solo SHALL usarse si las demás no tienen otro producto. Sin relacionados, la sección no SHALL mostrarse.

#### Scenario: Bota única en su categoría
- **GIVEN** una bota que es el único modelo de «Botas» y está en «Hombre»
- **WHEN** el comprador abre su ficha
- **THEN** ve debajo del producto otros modelos de «Hombre» y ninguno de «Niños»
