## MODIFIED Requirements

### Requirement: RNF-MV-02 Filtros JSONB indexados
La búsqueda SHALL aceptar `SearchInput.footwear` con talla, color, capellada y suela. Todos los atributos seleccionados SHALL coincidir en una misma variante activa y publicada en el canal actual. Los atributos SHALL persistirse en una proyección JSONB por variante, consultada mediante contención `@>` e índice GIN `jsonb_path_ops`. El producto MUST NOT tener horma; el filtro `horma` heredado SHALL ignorarse y sus valores SHALL estar vacíos.

#### Scenario: Actualización de los atributos indexados
- **WHEN** se guardan cambios de atributos de una variante
- **THEN** La proyección SHALL actualizarse en la misma transacción que los colores, materiales, opciones, nombres y vínculos de variante, incluidas bajas de opciones. Los materiales del modelo solo SHALL servir como alternativa cuando existe un único material y la variante no especifica otro. Los rangos de tallas y materiales ofrecidos por el modelo no SHALL inventar combinaciones inexistentes.

#### Scenario: Filtros combinados y paginación
- **WHEN** el comprador modifica los filtros del catálogo
- **THEN** Los filtros SHALL conservar texto, facetas, colecciones, agrupación y precios de la búsqueda. El storefront SHALL ofrecer los filtros en búsqueda y colecciones y reiniciar la paginación al cambiarlos. Sin atributos seleccionados SHALL conservarse la estrategia nativa.

#### Scenario: Atributos de variantes diferentes
- **GIVEN** un modelo con talla 38 de cuero y talla 39 sintética
- **WHEN** el comprador filtra talla 39 y cuero
- **THEN** ese modelo no se devuelve por combinar atributos de variantes distintas

#### Scenario: Retirada de publicación
- **WHEN** una variante se deshabilita, se da de baja o se retira del canal
- **THEN** el filtro deja de mostrarla aunque la actualización del índice de texto aún esté pendiente

#### Scenario: Plan y latencia
- **GIVEN** un conjunto de variantes de volumen y selectividad documentados
- **WHEN** se ejecuta una consulta combinada
- **THEN** se verifica mediante EXPLAIN ANALYZE el uso efectivo de GIN, sin forzar el planificador, y se mide un p95 objetivo de 85 ms
- **AND** el informe identifica muestras, calentamiento, infraestructura y exclusiones; una medición SQL o interna no se presenta como latencia HTTP de producción
