## Context

La forma de una percha (niveles y columnas por nivel) y la posición de cada par existen desde ECOMM-205, en `warehouse/shelf-layout.ts`. Faltaba una interfaz que las mostrara.

## Goals / Non-Goals

- Meta: diseñar y consultar perchas viéndolas, con una tarea por pestaña.
- Fuera de alcance: cambiar la forma guardada de una percha, las reglas del servidor o el mapa de perchas.

## Decisions

- **El código sigue una convención en el formulario, no en el servidor.** El formulario arma `P-` + fila (A–Z) + número de dos dígitos y propone el siguiente libre. El servidor conserva su formato anterior para no invalidar códigos existentes; una percha creada no cambia de código porque su QR lo lleva.
- **Un nivel sin columnas se dibuja como un solo cuadro y se guarda como 0.** El diseñador trabaja con un mínimo de 1 columna y traduce al guardar. Si la percha ya guardaba 1, se conserva.
- **El máximo de columnas se aplica a todos los niveles.** Después cada nivel se reduce en el diagrama.
- **Los paneles de las pestañas siguen montados.** Así no se pierde lo escrito ni la percha elegida al cambiar de pestaña. Los escáneres solo existen en la pestaña visible, para que la cámara se apague.
- **`warehouseShelfProducts` se consulta al abrir una percha.** El carrusel usa las cantidades de `warehouseShelfMap`, que ya cuenta por posición.
- **La paginación es del navegador.** La tabla ya tiene todas las combinaciones; los subtotales, los filtros y el ingreso cuentan todas las páginas.

## Risks / Trade-offs

- Con más de 6 columnas en un nivel, la tarjeta del carrusel resume el nivel en un cuadro. El detalle de la percha sí las dibuja todas, con desplazamiento horizontal si no caben.
- Los pares sin QR no tienen posición: no salen en el diagrama y el detalle los cuenta aparte.
