## ADDED Requirements

### Requirement: Variantes por rango de talla, filtros y columna fija
«Gestionar variantes» SHALL permitir elegir los rangos de talla al elegir combinaciones, marcar «—» en las tallas que una combinación no fabrica y no crearlas. La tabla SHALL filtrarse por rango, color, capellada, suela y «sin existencias», y el almacén SHALL elegir qué columna queda fija al desplazarse; la elección se recuerda en el navegador.

#### Scenario: Filtro sin existencias
- **WHEN** el almacén activa «Sin existencias»
- **THEN** la tabla muestra solo las filas sin pares en percha en las tallas visibles, y guardar sigue usando todas las combinaciones elegidas
