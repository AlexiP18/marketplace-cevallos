## 1. Implementación

- [x] 1.1 `WarehouseSerializationRow.product` y `pendingSerialization` con `productInfo.attach`.
- [x] 1.2 `serialization-table.ts`: filtros, perchas, páginas, selección y hojas de etiquetas de las órdenes creadas.
- [x] 1.3 `serialization-card.tsx`: casillas, «Dar QR a N filas», aviso con «Imprimir etiquetas», filtros, filas por página y páginas; `pair-operations.tsx` sin la tarjeta anterior.

## 2. Verificación

- [x] 2.1 `test/ecomm243.test.cjs` y las pruebas que revisan los archivos tocados.
- [x] 2.2 Tipos del servidor y del dashboard; `test:dashboard`.
- [x] 2.3 Copia aislada (bodeguero de nike, 45 filas): 25, 10 y páginas; filtros por percha y texto; elegir la página y las 45 del filtro; tres filas de dos productos crean tres órdenes y «Imprimir etiquetas (2 PDF)»; Etiquetas recibe las dos órdenes del mismo producto (10 pares, 2 variantes).
- **Pendiente (2.5):** generar el PDF de las órdenes juntas; la copia no tenía una plantilla de etiquetas para ese almacén.
- [x] 2.4 382 (oscuro), 385, 594 (oscuro), 669, 951 y 1280 px: sin desborde ni errores, sin objetivos menores de 24 px, axe sin hallazgos en la tarjeta; foco visible con el teclado.
