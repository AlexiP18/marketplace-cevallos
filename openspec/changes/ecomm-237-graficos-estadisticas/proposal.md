## Why

- Las tarjetas del Resumen daban la cifra del período y su variación, pero no cómo se movió día a día.
- «Evolución de ventas» mostraba solo barras: con datos diarios, los altibajos tapaban la tendencia.
- La distribución por género, tipo, estilo, capellada o suela del superadministrador era solo una tabla.
- Se evaluaron componentes externos (KPI Sparklines, Orders Trend, Donut Legend, Revenue Area, Storage Donut, Checkout Funnel, Active Users Line). Se eligieron los tres primeros; el resto repite un lugar cubierto o no tiene datos.

## What Changes

- Resumen: cada tarjeta (ventas, pedidos, pares y promedio por pedido) suma una curva diaria del período. El color y un ícono acompañan al texto de la variación, que no cambia. «Promedio por pedido» ahora también se compara con el período anterior.
- «Evolución de ventas»: barras y una línea con el promedio móvil de 7 días, 4 semanas o 3 meses según la agrupación, con una nota cuando el rango es corto y una tabla desplegable con los datos.
- Superadministrador, «Productos y variantes»: dona con los pares vendidos por el atributo elegido. Muestra las 5 categorías con más pares y suma el resto en «Otros». Cada fila de la leyenda dice pares y porcentaje, y al pulsarla saca la categoría del total.
- Se hace con recharts, ya instalado. Sin cambios en el servidor, el informe PDF ni la vista del taller.

## Impact

- Capacidad: `footwear-statistics` (modifica «Resumen y comparación»; agrega «Promedio móvil de ventas» y «Distribución por atributo en dona»).
- Código: `statistics/dashboard/statistics-model.ts`, `summary-tab.tsx`, `general-tabs.tsx` y los componentes nuevos `kpi-sparkline.tsx`, `segment-donut.tsx` y `chart-motion.ts`. Sin migraciones ni dependencias nuevas.
