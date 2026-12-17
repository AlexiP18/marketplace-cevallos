## 1. Datos

- [x] 1.1 Campo `factorMaterial` en `ajustesRangoTalla` con validación de 10 % a 300 % en el servidor

## 2. Cálculo y ficha

- [x] 2.1 `configurationCost` en `variant-grid.ts`, usado por `variantCost` y por las estimaciones de la ficha
- [x] 2.2 Contador «Material» por rango en la pestaña «Rangos de talla», que conserva el ajuste fijo al editarse
- [x] 2.3 La vista específica indica el porcentaje aplicado al costo

## 3. Verificación

- [x] 3.1 `test/ecomm238.test.cjs` y las pruebas que leen los archivos de precios
- [x] 3.2 Copia aislada de la base: ficha de un producto con porcentaje distinto de 100 %, estimaciones y variante creada
