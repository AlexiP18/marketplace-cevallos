## Context

`variantCost` sumaba costo base, ajuste del rango, de la capellada, de la suela y los extras. Los ajustes de capellada y suela son la diferencia sobre el costo base, no el costo del material completo. El usuario eligió mantenerlos así.

## Decisions

- Campo `factorMaterial` dentro de cada elemento de `ajustesRangoTalla`, en centésimas de punto (10000 = 100 %), igual que `margenGanancia`. Sin dato vale 100 %.
- Costo = base + ajuste fijo del rango + redondeo((capellada + suela) × porcentaje) + extras. El material escalado se redondea al centavo antes del margen y del IVA.
- Se conserva el ajuste fijo del rango para no cambiar precios existentes. En la ficha pasa a llamarse «Ajuste fijo».
- Límites de 10 % a 300 %, revisados en el servidor con un mensaje en español y en el contador de la ficha.
- `configurationCost` es la única fórmula: la usan la variante guardada y las estimaciones de la ficha.
- El tipo generado de la consulta puede no conocer el campo hasta regenerar `graphql-env.d.ts`; el cálculo acepta solo un número y si no, 100 %.

## Risks / Trade-offs

- Con la opción B, el porcentaje escala solo la diferencia de material sobre la base; la parte de material incluida en el costo base no cambia con la talla. El cálculo es aproximado y el taller puede compensarlo con el ajuste fijo.
- Cambiar el porcentaje no cambia el precio de las variantes ya creadas. Igual que con los demás ajustes, la fórmula se aplica a las variantes que se crean después.
