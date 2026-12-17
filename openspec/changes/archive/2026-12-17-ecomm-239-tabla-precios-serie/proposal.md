## Why

- El precio de cada variante salía solo de una fórmula. Para vender a un precio concreto, el taller tenía que mover los ajustes hasta que diera ese número.
- Con la opción B de ECOMM-238, el porcentaje de material no cambia nada cuando capellada y suela valen $0; el taller necesita poder corregir el resultado.
- Los cambios de precio no llegaban a las variantes ya creadas.

## What Changes

- «Precios por configuración» (antes «Precios estimados») se edita: cada celda es el PVP de un rango de talla con una capellada y una suela.
- La fórmula sugiere cada precio. Un precio escrito a mano queda marcado «Manual» con la sugerencia al lado, y se puede volver a la sugerencia por celda o todos juntos.
- La vista específica muestra el precio sin IVA que sale de un PVP manual y la ganancia o pérdida sobre el costo.
- Las variantes nuevas toman el precio manual si existe.
- «Variantes que ya existen»: el servidor revisa cuántas variantes cambian de precio con la ficha guardada, muestra ejemplos y, tras confirmar, las actualiza.
- Al cambiar el IVA, los precios manuales se ajustan igual que el precio de las variantes.

## Impact

- Capacidad: `footwear-pricing` (modifica «Vista general de estimaciones»; agrega «Precio manual por configuración» y «Precios de variantes existentes»).
- Datos: campo `preciosManuales` del producto (migración `1791781900000-add-product-manual-prices`, columna `jsonb`).
- API admin: `footwearVariantPricePreview` y `applyFootwearVariantPrices`.
- Código: `pricing.ts` (fórmula compartida por la ficha y el servidor), `variant-pricing.service.ts`, `price-tax.service.ts`, `price-table.tsx`, `product-pricing-input.tsx`, `price-tax-page.tsx`.
