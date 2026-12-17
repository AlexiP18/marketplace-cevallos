## MODIFIED Requirements

### Requirement: Kardex operativo RF-10
El administrador SHALL consultar los movimientos de stock de Vendure en orden cronológico descendente, con número de movimiento, fecha, variante, percha o ubicación, tipo, área, origen, destino, cantidad, usuario cuando exista y saldo físico y reservado resultante. Los movimientos SHALL verse en las pestañas «General», «Entradas», «Salidas» y «Ajustes», cada una con su cuenta. Los traslados y las reservas SHALL verse en «General». El Kardex SHALL mostrar cada tipo de movimiento con su área y su descripción. SHALL poder filtrar por fechas, SKU o código de modelo, tipo y usuario. SHALL poder elegir las columnas visibles, hasta dos columnas fijas y 10, 25, 50 o 100 filas por página. Los movimientos no SHALL tener opciones de edición o borrado; las correcciones SHALL generar un nuevo ajuste justificado por un administrador.

#### Scenario: Corrección de merma
- **GIVEN** una percha con diez pares físicos y sin reservas
- **WHEN** un administrador registra una merma de un par con motivo
- **THEN** el stock queda en nueve y aparece un nuevo asiento con su identidad y motivo

#### Scenario: Traslado de recepción a una percha
- **GIVEN** un par en recepción
- **WHEN** el almacenista lo ubica en la percha P-A03
- **THEN** «General» muestra la salida con origen «Recepción» y destino «P-A03», y la entrada con los mismos lugares

#### Scenario: Pestaña de entradas
- **WHEN** el almacenista abre «Entradas»
- **THEN** ve los ingresos del taller con su orden de ingreso como origen, las devoluciones y las ventas canceladas, y ningún traslado

#### Scenario: Columnas y filas por página
- **WHEN** el almacenista oculta «Reservado», fija «N.º» y «Fecha» y elige 50 filas por página
- **THEN** la tabla muestra 50 movimientos con esas dos columnas fijas al desplazar a lo ancho, y lo recuerda al volver
