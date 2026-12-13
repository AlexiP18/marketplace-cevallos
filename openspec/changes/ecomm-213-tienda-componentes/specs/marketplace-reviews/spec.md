## ADDED Requirements

### Requirement: Calificación con estrellas y su palabra
Al escribir una reseña, la calificación SHALL elegirse de 1 a 5 estrellas enteras con el puntero, el dedo o las flechas del teclado, y SHALL mostrar la palabra que le corresponde además de las estrellas. Un lector de pantalla SHALL anunciar cada opción.

#### Scenario: Elegir con el teclado
- **GIVEN** una compradora con 3 estrellas elegidas
- **WHEN** pulsa la flecha derecha
- **THEN** quedan elegidas 4 estrellas y se lee «4 · Buena»
