## 1. Datos y cálculo

- [x] 1.1 Campo `preciosManuales` con validación y migración
- [x] 1.2 `pricing.ts` con `configurationPrice`, `manualPrice` y `netFromPvp`; `variantPrice` usa el precio manual
- [x] 1.3 Ajuste de los precios manuales al cambiar el IVA

## 2. Servidor

- [x] 2.1 `VariantPricingService` y resolver con `footwearVariantPricePreview` y `applyFootwearVariantPrices`

## 3. Ficha

- [x] 3.1 Celdas editables con marca «Manual», sugerencia y botón para volver a ella
- [x] 3.2 Aviso de precios manuales con «Volver todo a la sugerencia»
- [x] 3.3 Desglose de un PVP manual con ganancia o pérdida
- [x] 3.4 «Variantes que ya existen» con revisión, ejemplos y confirmación

## 4. Verificación

- [x] 4.1 `test/ecomm239.test.cjs` y pruebas relacionadas
- [x] 4.2 Copia aislada de la base: precio manual, variantes nuevas y existentes, cambio de IVA, anchos y modo oscuro
