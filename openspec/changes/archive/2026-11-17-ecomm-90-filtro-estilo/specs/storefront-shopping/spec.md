## MODIFIED Requirements

### Requirement: Características del calzado en compra al detal
En la categoría, la búsqueda y la página del taller, el bloque «Características del calzado» SHALL tener un ícono en su título. SHALL ofrecer Talla, Color, Estilo, Capellada y Suela, con los valores del calzado que se está viendo. El filtro de color SHALL mostrar cada color con su círculo y el nombre que registró el taller. El de estilo SHALL ofrecer en píldoras, como el de color, los estilos con productos en lo que se está viendo. El bloque no SHALL ofrecer Horma ni facetas genéricas, y un enlace con `horma=` no SHALL filtrar.

#### Scenario: Elegir un color
- **WHEN** el comprador pulsa Negro en una categoría
- **THEN** la lista se limita al calzado negro de esa categoría, el botón queda marcado y aparece «Limpiar filtros»
- **AND** al pulsarlo otra vez o limpiar, vuelve todo el calzado de la categoría

#### Scenario: Elegir un estilo
- **GIVEN** la categoría Hombre con estilos Zapatillas, Casual, Urbano, Botas y Sandalias
- **WHEN** el comprador pulsa Zapatillas
- **THEN** la lista muestra solo las zapatillas de la categoría, combinadas con las tallas y los demás filtros elegidos

#### Scenario: Valor que ya no existe
- **GIVEN** un enlace con un color, una talla o un estilo que ya no está disponible
- **WHEN** el comprador lo abre
- **THEN** el valor sigue visible y marcado en el bloque, para poder quitarlo, y la página no falla

#### Scenario: Celular
- **WHEN** el comprador abre el bloque en una pantalla de 390 px
- **THEN** los colores y los estilos pasan a varias filas sin desplazamiento horizontal
