## ADDED Requirements

### Requirement: Encabezado de categoría
Cada página de categoría SHALL abrir con un encabezado destacado y un único `h1`. El encabezado SHALL mostrar el ícono y el color de la categoría, un texto de presentación en es, en o de, y las cifras del catálogo: modelos, rango de tallas con existencias y precio desde. SHALL incluir accesos a las subcategorías con modelos y fotos que enlazan a cada ficha. Sin modelos, MUST NOT mostrar cifras vacías y SHALL llevar al catálogo completo.

#### Scenario: Categoría con modelos
- **GIVEN** la categoría Hombre con 9 modelos en tallas 21 a 43, el más barato a $23,60, y modelos en Zapatillas, Casual, Urbano, Botas y Sandalias
- **WHEN** el comprador abre Hombre
- **THEN** ve «9 Modelos», «21–43 Tallas», «$23,60 Desde» y un acceso a cada una de esas subcategorías con su cantidad

#### Scenario: Categoría sin modelos
- **GIVEN** la categoría Infantil sin modelos publicados
- **WHEN** el comprador la abre
- **THEN** el encabezado explica que aún no hay modelos y ofrece ver todo el catálogo, sin cifras ni subcategorías

### Requirement: Encabezado de talleres
El listado de talleres SHALL abrir con un encabezado destacado y un único `h1` que muestre:
- la cantidad de talleres activos y de modelos publicados;
- cómo se compra (directo al taller, al detal o por mayor, y formas de pago);
- accesos a los talleres;
- la invitación a vender en el marketplace.

Los textos SHALL estar en es, en y de.

#### Scenario: Listado de talleres
- **WHEN** el comprador abre Talleres
- **THEN** ve cuántos talleres activos y modelos publicados hay, cómo se compra, los logos que llevan a cada taller (en pantallas medianas o mayores) y el enlace «Vende con nosotros»
