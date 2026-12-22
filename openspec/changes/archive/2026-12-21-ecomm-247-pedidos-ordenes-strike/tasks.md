## 1. Servidor

- [x] 1.1 `activeCustomerOrderIndex` y `orderOutcome`: número de orden, talleres, pares y quién canceló.
- [x] 1.2 `inProgressOrderCode`: lo ya cobrado no bloquea si otro taller de la compra se canceló.
- [x] 1.3 Logo del taller en el avance del pedido.
- [x] 1.4 `workshopStrikeNotices` y su modal en el dashboard.

## 2. Tienda

- [x] 2.1 «Mis pedidos»: «# de orden», badges por taller, grupos y paginación.
- [x] 2.2 Cabecera del pedido: número de orden y una fila por taller.
- [x] 2.3 Comprobante rechazado: ícono en la fila y contactos en círculos.
- [x] 2.4 «Escribir a [taller]» y «Agregar dirección» con encabezado y pie fijos.

## 3. Verificación

- [x] 3.1 `test/ecomm247.test.cjs`, `tests/account/ecomm247.test.mjs` y la integración `test:reputation-cases` ampliada con el número de orden, el perfil y el aviso de strike.
- [x] 3.2 Tipos del servidor, del dashboard y de la tienda; ESLint; arquitectura; builds de producción de la tienda y del dashboard.
- [x] 3.3 Copia aislada, pedido con un taller pagado y dos cancelados: perfil libre, tres filas, ícono en el taller que rechazó, tooltip con el cursor y con el teclado.
- [x] 3.4 Lista de 40 compras y detalle sin desborde a 320, 382, 385, 594, 669, 951 y 1280 px.
- [x] 3.5 Aviso de strike con la sesión del personal abierta: a los 17 s, sin recargar, y no se repite.
- [x] 3.6 Suites completas: tienda 371 de 371; servidor 805 de 806, y la restante (S10, arranque en modo de desarrollo) pasa al ejecutarla sin carga.
