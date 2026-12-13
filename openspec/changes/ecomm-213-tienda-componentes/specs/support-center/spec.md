## ADDED Requirements

### Requirement: Búsqueda y temas en las preguntas frecuentes
La página de ayuda SHALL buscar en las preguntas y en sus respuestas sin distinguir mayúsculas ni tildes, resaltar lo encontrado y filtrar por tema, con la cantidad de preguntas de cada uno. Cada pregunta SHALL tener una dirección propia que la abre. Sin resultados, la página SHALL ofrecer limpiar la búsqueda.

#### Scenario: Buscar sin tilde
- **WHEN** un comprador busca «ENVIO»
- **THEN** ve «¿Cuánto cuesta el envío?» con la palabra resaltada

#### Scenario: Enlace a una pregunta
- **GIVEN** un comprador que recibió el enlace de una pregunta
- **WHEN** lo abre
- **THEN** la página de ayuda llega a esa pregunta con su respuesta abierta
