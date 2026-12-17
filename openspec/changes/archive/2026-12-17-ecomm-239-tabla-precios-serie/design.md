## Context

La fórmula de precios vivía en un archivo del dashboard. Las variantes se creaban con el precio que calculaba el navegador y nada actualizaba las existentes. El IVA puede cambiar desde la página del IVA, con o sin recálculo de los PVP.

## Decisions

- El precio manual es un PVP, lo que paga el comprador, porque es la cifra que el taller conoce y la que muestra la tabla. En un canal sin IVA incluido la variante guarda el precio sin IVA que le corresponde.
- Se guarda en el producto (`preciosManuales`: rango, capellada, suela y precio), uno por configuración, de $0,01 a $10.000, validado en el servidor.
- Escribir en una celda el mismo valor que la sugerencia quita el precio manual: así una celda manual es siempre una diferencia real.
- La fórmula pasa a `footwear-catalog/pricing.ts`, módulo puro. La ficha, la tabla de variantes y el servidor usan las mismas funciones; `dashboard/components/variant-grid.ts` la reexporta.
- Aplicar a variantes existentes se calcula en el servidor (RNF-08) con los datos guardados, el IVA del canal y los rangos del taller. Con cambios sin guardar en la ficha el botón queda desactivado con una explicación. Solo cambia el precio del canal activo, en tandas de 50 variantes.
- Una variante sin talla, capellada o suela, o con una talla fuera de los rangos del producto, no se toca y se cuenta aparte.
- Cambio de IVA: en un canal con IVA incluido, los precios manuales se recalculan solo si se recalculan los PVP; en uno sin IVA incluido siempre, porque ahí la variante mantiene el precio sin IVA.
- `optionGroupMatches` pasa a `shared/variant-grid.ts` para que el servidor reconozca los grupos de talla, capellada y suela igual que el dashboard.
- Sin indicador giratorio: el botón cambia su texto («Revisando…», «Aplicando…») y marca `aria-busy`.

## Risks / Trade-offs

- Los precios manuales de opciones que se quitan del producto se conservan y no se muestran en la tabla. El aviso los cuenta y «Volver todo a la sugerencia» los borra.
- Revisar y aplicar son dos pasos: si la ficha cambia entre los dos, se aplica lo guardado en ese momento.
