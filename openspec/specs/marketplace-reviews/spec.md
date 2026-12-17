# marketplace-reviews Specification

## Purpose
Reseñas y calificaciones de productos y talleres hechas por compradores verificados, su publicación en la tienda y su moderación por cada taller y por el superadministrador.

## Requirements

### Requirement: Reseñas solo de compradores verificados
El sistema SHALL permitir calificar de 1 a 5 estrellas y comentar un producto o un taller solo a clientes con sesión que tengan un pedido del taller pagado, enviado o entregado con ese producto o en ese taller. Cada cliente SHALL tener como máximo una reseña por producto y una por taller. El cliente SHALL poder editarla y eliminarla. El servidor SHALL validar la compra y los textos: título opcional de hasta 120 caracteres (solo en productos) y comentario de 10 a 2000 caracteres.

#### Scenario: Comprador verificado
- **GIVEN** una clienta con un pedido entregado del producto
- **WHEN** publica 5 estrellas y un comentario válido
- **THEN** la reseña se publica de inmediato con su nombre como «Paola O.» y «Compra verificada»

#### Scenario: Cliente que no compró
- **GIVEN** un cliente con sesión sin pedidos pagados de ese producto
- **WHEN** intenta calificarlo
- **THEN** el servidor lo rechaza y la tienda indica que solo quienes compraron pueden calificarlo

#### Scenario: Sin sesión
- **GIVEN** un visitante sin sesión
- **WHEN** abre las opiniones del producto
- **THEN** ve las reseñas publicadas y una invitación a iniciar sesión, sin formulario

#### Scenario: Segunda reseña del mismo cliente
- **GIVEN** un cliente que ya calificó el producto
- **WHEN** vuelve a enviar una calificación
- **THEN** se actualiza su reseña existente en lugar de crear otra

### Requirement: Resumen y opiniones en la tienda
La ficha de producto y la página del taller SHALL mostrar el promedio con un decimal, la cantidad y la distribución por estrellas de las reseñas publicadas, junto con las opiniones de la más reciente a la más antigua y la respuesta pública del taller. La ficha y la cabecera del taller SHALL mostrar la calificación promedio con un enlace a la sección cuando haya reseñas. Las reseñas ocultas SHALL quedar fuera de la lista y del resumen.

#### Scenario: Producto con reseñas
- **GIVEN** un producto con dos reseñas publicadas de 5 y 4 estrellas
- **WHEN** el comprador abre la ficha
- **THEN** ve «4,5 (2 opiniones)» junto al título y la sección con la distribución y ambas opiniones

#### Scenario: Reseña oculta
- **GIVEN** una reseña ocultada por moderación
- **WHEN** cualquier comprador abre la ficha
- **THEN** no la ve ni cuenta en el promedio; su autor la ve en «Tu opinión» con el motivo

### Requirement: Moderación y respuesta del taller
El dashboard SHALL ofrecer «Reseñas» con filtros por tipo y estado. El administrador de un almacén SHALL ver solo las reseñas de sus productos y de su taller, responderlas en público, y ocultarlas con un motivo o volver a publicarlas. El superadministrador SHALL ver todas y ocultarlas o volver a publicarlas, pero no SHALL responder en nombre del taller. Ocultar SHALL exigir un motivo, y editar una reseña oculta no SHALL volver a publicarla.

#### Scenario: Respuesta del taller
- **GIVEN** el administrador del taller dueño del producto
- **WHEN** responde una reseña
- **THEN** la respuesta aparece en la tienda como «Respuesta de <taller>»

#### Scenario: Reseña de otro taller
- **GIVEN** el administrador de un almacén
- **WHEN** intenta responder u ocultar una reseña de otro taller
- **THEN** el servidor lo rechaza

#### Scenario: Superadministrador
- **GIVEN** el superadministrador en «Reseñas»
- **WHEN** revisa la lista
- **THEN** ve las reseñas de todos los talleres con «Ocultar» y sin «Responder»

### Requirement: Calificación con estrellas y su palabra
Al escribir una reseña, la calificación SHALL elegirse de 1 a 5 estrellas enteras con el puntero, el dedo o las flechas del teclado, y SHALL mostrar la palabra que le corresponde además de las estrellas. Un lector de pantalla SHALL anunciar cada opción.

#### Scenario: Elegir con el teclado
- **GIVEN** una compradora con 3 estrellas elegidas
- **WHEN** pulsa la flecha derecha
- **THEN** quedan elegidas 4 estrellas y se lee «4 · Buena»
