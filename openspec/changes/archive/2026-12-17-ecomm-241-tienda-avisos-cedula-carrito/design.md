## Context

`activeCustomer.orders` de Vendure filtra por el canal de la petición. En el marketplace, el pedido de cada taller (`Seller`) pertenece también al canal de la tienda, así que la lista incluye el pedido del comprador (`Aggregate`) y sus pedidos de taller. `marketplaceProgress` de un pedido de taller devuelve ese mismo taller.

## Decisions

- Se filtra en la consulta (`type: {notEq: "Seller"}`), así los 10 pedidos pedidos son todos del comprador. Además, las funciones puras descartan repetidos por si otra consulta los trae.
- Se conserva el primer aviso de cada ID, que enlaza al pedido del comprador.
- La selección se limpia solo cuando se agregaron todos los pares pedidos. Si el taller tenía menos, se avisa y la selección se queda para revisarla.
- La compra rápida de las tarjetas no cambia en este lote: su botón muestra «Agregado» con la selección vigente.

## Cédula del registro (no reproducido)

En una copia aislada de la base se probó: registro por la API, registro con el formulario de la tienda, verificación desde el enlace de la tienda, inicio de sesión y apertura del perfil desde el pie de página. En todos los casos la base guardó la cédula y el perfil la mostró. Queda pendiente con el usuario el paso a paso exacto.
