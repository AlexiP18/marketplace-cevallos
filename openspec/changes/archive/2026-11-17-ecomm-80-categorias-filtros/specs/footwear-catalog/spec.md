## ADDED Requirements

### Requirement: Categorías por la clasificación del producto
Las categorías de calzado SHALL armarse con el Género, Tipo y Estilo que el taller elige en la ficha del producto, sin asignar facetas a mano. Un producto sin tipo SHALL contar como Adulto y uno sin género como Unisex. Al cambiar la clasificación de un producto, SHALL cambiar sus categorías sin pasos manuales.

#### Scenario: Reparto por categoría
- **WHEN** el comprador abre una categoría
- **THEN** Hombre y Mujer muestran el calzado de su género y el Unisex, de tipo Adulto o Teen
- **AND** Niños muestra el tipo Niño, Infantil el tipo Infantil y cada subcategoría agrega su estilo

#### Scenario: Calzado unisex de adulto
- **GIVEN** un producto activo con género Unisex y tipo Adulto, estilo Zapatillas
- **WHEN** el comprador abre Hombre, Mujer, «Hombre - Zapatillas» o Niños
- **THEN** lo encuentra en las tres primeras y no en Niños

#### Scenario: Clasificación incompleta
- **GIVEN** un producto con género Hombre y sin tipo
- **WHEN** el comprador abre Hombre
- **THEN** lo encuentra, porque sin tipo cuenta como Adulto

#### Scenario: Categorías sembradas con facetas
- **GIVEN** una categoría sembrada que aún filtra por las facetas «Tipo de Calzado» o «Tipo de Estilo»
- **WHEN** se despliega la versión y arranca el servidor
- **THEN** la categoría pasa a filtrar por la clasificación del producto y su contenido se recalcula
- **AND** las colecciones con otros filtros no cambian

### Requirement: Valores de filtros por categoría o taller
`footwearFilterValues` SHALL aceptar una categoría o un taller y devolver solo los valores de sus variantes activas en el canal. SHALL devolver los colores que registraron los talleres, con el valor que filtra, el nombre más usado y el código hexadecimal más usado, si es válido.

#### Scenario: Colores de una categoría
- **GIVEN** variantes de Niños registradas como Verde `#2e8b57` y Negro `#000000`
- **WHEN** la tienda pide los valores de Niños
- **THEN** recibe Verde y Negro con sus códigos, sin códigos sueltos ni colores de otras categorías

#### Scenario: Categoría inválida
- **WHEN** se pide una categoría o un taller de más de 200 caracteres
- **THEN** la API responde con un error de entrada
