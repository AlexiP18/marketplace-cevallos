## 1. Latencia de reservas
- [x] 1.1 Línea base y perfilado por fases.
- [x] 1.2 Cambios en `ReservationService`, `CheckoutStockService` e `index-worker.ts`, con prueba unitaria.
- [x] 1.3 Al menos 3 corridas consecutivas del benchmark estricto, todas registradas: 13 corridas en 3 series, 10 dentro de los límites; RNF-MV-03 queda sin certificar.

## 2. Campaña k6
- [x] 2.1 Guion autenticado y arnés aislado.
- [x] 2.2 Escenarios escaso y suficiente con verificación SQL.

## 3. Regresión y entrega
- [x] 3.1 Batería transversal, catálogo con `inStock` y tiempos HTTP.
- [x] 3.2 Informes, JSON consolidado y `docs/verification-performance-durability.md`.
