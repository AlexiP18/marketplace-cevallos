## MODIFIED Requirements

### Requirement: Resumen y comparación
El administrador SHALL ver pedidos, pares, venta de artículos, promedio por pedido y reembolsos, con comparación frente al período anterior de igual duración. Cada tarjeta SHALL mostrar la curva diaria del período, y el sentido de la variación SHALL indicarse con texto además del color.

#### Scenario: Resumen mensual
- **GIVEN** ventas en el período seleccionado y en el anterior
- **WHEN** se abre «Resumen»
- **THEN** se muestran los indicadores actuales y su variación frente al período anterior

#### Scenario: Curva diaria de una tarjeta
- **GIVEN** un período con días con y sin pedidos
- **WHEN** se abre «Resumen»
- **THEN** cada tarjeta muestra la curva diaria de su cifra, y la del promedio por pedido omite los días sin pedidos

## ADDED Requirements

### Requirement: Promedio móvil de ventas
«Evolución de ventas» SHALL mostrar, junto a las barras por período, el promedio de los últimos 7 días, 4 semanas o 3 meses según la agrupación, solo desde que el rango completa esa ventana, y SHALL ofrecer los datos del gráfico en una tabla.

#### Scenario: Rango corto
- **GIVEN** un rango de 30 días agrupado por mes
- **WHEN** se abre «Evolución de ventas»
- **THEN** no se dibuja el promedio y una nota indica cuántos períodos necesita

### Requirement: Distribución por atributo en dona
En «Productos y variantes», el superadministrador SHALL ver los pares vendidos por el atributo elegido en una dona con las 5 categorías con más pares y el resto sumado en «Otros». Cada categoría de la leyenda SHALL indicar pares y porcentaje y SHALL poder sacarse del total y volver a sumarse.

#### Scenario: Categoría fuera del total
- **GIVEN** la distribución por estilo con varias categorías vendidas
- **WHEN** el superadministrador pulsa una categoría de la leyenda
- **THEN** la dona y los porcentajes se recalculan sin esa categoría, y la leyenda la muestra como fuera del total
