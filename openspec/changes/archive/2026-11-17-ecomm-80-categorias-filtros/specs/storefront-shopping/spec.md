## ADDED Requirements

### Requirement: Características del calzado en compra al detal
En la categoría, la búsqueda y la página del taller, el bloque «Características del calzado» SHALL ofrecer solo Talla, Color, Capellada y Suela, con los valores del calzado que se está viendo. El filtro de color SHALL mostrar cada color con su círculo y el nombre que registró el taller. El bloque no SHALL ofrecer Horma ni facetas genéricas, y un enlace con `horma=` no SHALL filtrar.

#### Scenario: Elegir un color
- **WHEN** el comprador pulsa Negro en una categoría
- **THEN** la lista se limita al calzado negro de esa categoría, el botón queda marcado y aparece «Limpiar filtros»
- **AND** al pulsarlo otra vez o limpiar, vuelve todo el calzado de la categoría

#### Scenario: Valor que ya no existe
- **GIVEN** un enlace con un color o una talla que ya no está disponible
- **WHEN** el comprador lo abre
- **THEN** el valor sigue visible y marcado en el bloque, para poder quitarlo

#### Scenario: Celular
- **WHEN** el comprador abre el bloque en una pantalla de 390 px
- **THEN** los colores pasan a varias filas sin desplazamiento horizontal
