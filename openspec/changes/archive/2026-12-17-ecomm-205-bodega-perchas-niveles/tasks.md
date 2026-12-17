## 1. Datos
- [x] 1.1 Migración `1791780900000-warehouse-shelf-positions`: forma de la percha, posición del par, tarea por reubicar, registro de impresiones y motivos de baja.

## 2. Servidor
- [x] 2.1 Forma de la percha al crear y al editar, con rechazo si deja pares sin lugar.
- [x] 2.2 Ubicación y devolución con posición; tarea por reubicar al cancelar.
- [x] 2.3 Alistamiento ordenado por posición; mapa, tabla de pares y tareas.
- [x] 2.4 Baja con código de motivo; detalle del par con pedido y despacho.
- [x] 2.5 Código de barras obligatorio, registro de reimpresiones y varios ingresos por PDF.
- [x] 2.6 SKU descriptivo de las variantes nuevas.

## 3. Dashboard
- [x] 3.1 Editor de percha y ubicación por percha, nivel y columna.
- [x] 3.2 Cajas por reubicar, posición y aviso en Alistamiento.
- [x] 3.3 Conteo en tres grupos y baja con motivo en «Control de pares».
- [x] 3.4 Mapa de perchas con tabla filtrable.
- [x] 3.5 Etiquetas: aviso del código de barras y reimpresiones anteriores.
- [x] 3.6 Matriz de variantes: ingreso en recepción y enlace a las etiquetas.

## 4. Verificación
- [x] 4.1 Pruebas unitarias `ecomm205.test.cjs`.
- [x] 4.2 Pruebas de integración `warehouse-pairs`, `warehouse-control` y `warehouse-relabel` sobre una copia temporal de PostgreSQL, con las secciones de ECOMM-205.
- [x] 4.3 Migración sobre una copia aislada de la base y recorrido en el navegador: percha con niveles, ingreso desde la matriz, PDF con dos ingresos, ubicación, mapa, conteo y baja.
- **Pendiente (4.4):** Avisos de posición y «por reubicar» en la pantalla de Alistamiento con un pedido real (el servidor está cubierto por la integración).
