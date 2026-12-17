## Implementación
- [x] 1.1 Registro: celular repetido leído completo y buscado entre los cuatro celulares.
- [x] 1.2 Guía de inicio: progreso calculado en el servidor, botón en la barra superior, acceso desde «Recorridos» y texto del peso en el paso 5.
- [x] 1.3 Mi almacén: interruptores en cobros, billeteras y cuenta secundaria.
- [x] 1.4 Página en la tienda: logo, interruptores en el horario, acciones bajo la vista previa y sin enlace mayorista (también en la tienda).
- [x] 1.5 Envíos: pestañas en una fila, calculadora en dos columnas sin el bloque de origen y peso, cooperativas de bus a habilitar con migración, y tiempo de entrega por opciones.
- [x] 1.6 Productos: Fotos en la columna principal y tabla de combinaciones con ingreso a percha.

## Verificación
- [x] 2.1 Servidor: 593/593 pruebas, tipos del dashboard y build completo.
- [x] 2.2 Storefront: 277/277 pruebas, `upgrade:validate`, lint (0 errores) y `tsc`.
- [x] 2.3 Migración: el servidor local en ejecución la aplicó sobre la base de desarrollo el 2026-12-07 y creó 20 preferencias de cooperativa de bus, todas habilitadas (ids 14 a 33). Equivalen al comportamiento anterior: sin preferencia, la cooperativa se ofrecía.
- **Pendiente (2.4):** Revisión en el navegador: guía de inicio, Mi almacén, Página en la tienda, Envíos y Gestionar variantes con un ingreso real a percha.
