## Implementation
- [x] 1.1 Espera de la cola `update-search-index` en la prueba.
- [x] 1.2 Filas del índice de la prueba reemplazadas, no omitidas.

## Evidencia
- [x] 2.1 Diagnóstico: trabajos `update-variants` y `update-variants-by-id` pendientes antes del `UPDATE`; con una pausa de 1,5 s después del `UPDATE`, 3/3 corridas fallaban.
- [x] 2.2 Con la corrección y la misma pausa: 3/3 corridas pasan. Sin pausa: 5/5 en modo funcional y 1/1 completa (RNF-MV-02 p95 22,9 ms).
