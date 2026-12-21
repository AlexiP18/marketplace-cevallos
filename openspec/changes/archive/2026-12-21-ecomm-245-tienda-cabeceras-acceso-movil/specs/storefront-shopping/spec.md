## ADDED Requirements

### Requirement: Calzado apoyado en la línea de los encabezados
Los encabezados de categoría y del catálogo SHALL apoyar cada zapato en la línea según el contorno de su foto, sin recortarlo. Si la foto no se puede medir, SHALL mostrarse completa. Si la foto no existe, SHALL usarse otro modelo de la misma subcategoría o el icono de calzado.

#### Scenario: Foto con márgenes
- **GIVEN** un modelo cuya foto de estudio deja un tercio de la imagen en blanco
- **WHEN** el comprador abre su categoría
- **THEN** la suela toca la línea y el blanco de la foto no se ve sobre el color del encabezado

#### Scenario: Foto con escena
- **GIVEN** un modelo fotografiado en la calle, sin fondo blanco
- **WHEN** el comprador abre su categoría
- **THEN** la foto se ve completa, sin recortes

### Requirement: Páginas de acceso en una sola pantalla
«Ingresar» SHALL mostrar el título, el correo, la contraseña, el botón, «Olvidé mi contraseña» y «Crear una cuenta» en la primera pantalla de un celular de 390 × 844. «Ingresar», «Olvidé mi contraseña» y «Restablecer contraseña» SHALL tener un título principal y sus textos en es, en y de.

#### Scenario: Ingresar en el celular
- **WHEN** el cliente abre «Ingresar» en un celular de 390 × 844
- **THEN** ve el formulario completo y los dos enlaces sin desplazarse

### Requirement: Datos escritos antes de que cargue la página
Los formularios de acceso SHALL conservar lo que el cliente escribió o su navegador completó antes de que la página terminara de cargar. Un formulario con contraseña MUST NOT enviarla en la dirección de la página.

#### Scenario: Conexión lenta
- **GIVEN** una conexión en la que la página tarda en cargar
- **WHEN** el cliente escribe su correo y su contraseña apenas aparece el formulario
- **THEN** los dos campos siguen llenos cuando la página termina de cargar, y al pulsar «Ingresar» entra a su cuenta

#### Scenario: Envío antes de cargar
- **WHEN** el cliente pulsa «Ingresar» antes de que la página termine de cargar
- **THEN** la dirección de la página no contiene su contraseña

#### Scenario: Error en un envío antes de cargar
- **GIVEN** un formulario de acceso enviado antes de que la página termine de cargar
- **WHEN** el servidor lo rechaza, por ejemplo por una contraseña incorrecta
- **THEN** la misma página se muestra completa con el mensaje del error, y su dirección lleva solo el código del error, nunca lo escrito
- **AND** un código que la página no conoce no muestra ningún mensaje

### Requirement: Tamaños para pantalla táctil
Con pantalla táctil, los campos, las listas y los botones SHALL medir 44 px de alto o más, y los enlaces 24 px o más. El texto SHALL medir 12 px o más. Los elementos de la barra de menús MUST NOT encimarse. Una fila que se desplaza de lado SHALL mostrar una señal de que hay más.

#### Scenario: Barra de menús
- **WHEN** el comprador abre la tienda en una pantalla de 390 px
- **THEN** las secciones terminan antes de los botones de sonido, idioma y tema, y la última visible se difumina para indicar que hay más

#### Scenario: Pestañas de la cuenta
- **GIVEN** un cliente en «Reputación» en una pantalla de 390 px
- **WHEN** se abre la página
- **THEN** la pestaña «Reputación» está a la vista y marcada

## MODIFIED Requirements

### Requirement: Encabezado de categoría
Cada categoría SHALL abrir con su nombre como único `h1` y, en la misma línea, un zapato real por subcategoría con modelos. Cada zapato SHALL llevar a su subcategoría, con su nombre y su cantidad. Una oración SHALL decir los modelos, las tallas con existencias y el precio desde. Sin modelos, MUST NOT mostrar cifras vacías y SHALL llevar al catálogo completo.

#### Scenario: Categoría con modelos
- **GIVEN** la categoría Hombre con 9 modelos en tallas 21 a 43, el más barato a $23,60, y modelos en Zapatillas, Casual, Urbano, Botas y Sandalias
- **WHEN** el comprador abre Hombre
- **THEN** ve «9 modelos en tallas 21 a 43, desde $23,60» y un zapato de cada una de esas subcategorías, con su nombre y su cantidad

#### Scenario: Categoría sin modelos
- **GIVEN** la categoría Infantil sin modelos publicados
- **WHEN** el comprador la abre
- **THEN** el encabezado explica que aún no hay modelos y ofrece ver todo el calzado, sin cifras ni subcategorías

#### Scenario: Subcategoría
- **WHEN** el comprador abre Botas dentro de Hombre
- **THEN** el título es «Botas», la miga dice «Inicio / Hombre / Botas» y los demás estilos de Hombre siguen a la vista, con Botas marcada como la página actual

#### Scenario: Primera pantalla del celular
- **WHEN** el comprador abre Hombre en un celular de 390 × 844
- **THEN** ve el comienzo de los productos sin desplazarse

### Requirement: Encabezado de talleres
El listado de talleres SHALL abrir con un único `h1` y el plano de calles del centro de Cevallos, con las calles que tienen talleres resaltadas según la dirección que cada taller muestra. El encabezado SHALL decir cuántos talleres y modelos hay, cómo se compra y cómo vender en el marketplace. El plano SHALL tener un texto alternativo y atribuir sus datos a OpenStreetMap. Los textos SHALL estar en es, en y de.

#### Scenario: Listado de talleres
- **WHEN** el comprador abre Talleres
- **THEN** ve cuántos talleres y modelos publicados hay, cómo se compra, el plano con las calles que tienen talleres y el enlace «Vende con nosotros»

#### Scenario: Dirección oculta
- **GIVEN** un taller que ocultó su dirección en su página de la tienda
- **WHEN** el comprador abre Talleres
- **THEN** la calle de ese taller no se resalta por él

### Requirement: Miniaturas sin imágenes rotas
Si la foto de un producto no carga, las tarjetas, la ficha, el checkout, el carrito, la confirmación y «Mis pedidos» SHALL mostrar un icono de calzado con el nombre del producto como texto accesible, en lugar de una imagen rota. La rueda del inicio y la vitrina de cada taller SHALL omitir ese modelo.

#### Scenario: Foto ausente en el CDN
- **GIVEN** un producto cuya foto responde 404 en el CDN
- **WHEN** el comprador abre el resumen del checkout
- **THEN** ve el icono de calzado en el lugar de la foto, con el mismo tamaño

#### Scenario: Foto ausente en el listado
- **GIVEN** un producto cuya foto responde 404
- **WHEN** el comprador abre su categoría
- **THEN** la tarjeta muestra el icono de calzado y sigue llevando a la ficha

#### Scenario: Foto ausente en la rueda del inicio
- **GIVEN** un producto cuya foto responde 404
- **WHEN** el comprador abre el inicio
- **THEN** la rueda muestra los demás modelos y ningún espacio vacío

## REMOVED Requirements

### Requirement: Galería que se expande en los encabezados
**Reason**: el pedido del 2026-12-20 cambia el diseño de los dos encabezados que la usaban. En el celular, la galería empujaba los productos por debajo de los 1400 px.
**Migration**: las fotos del encabezado de categoría pasan a la percha, una por subcategoría; el encabezado de talleres pasa al plano de calles. `FluidExpandingGrid` y `fluid-grid-layout.ts` salen del código con sus pruebas.
