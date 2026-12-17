## Estados nuevos
| Estado | Ubicación | Stock de Vendure | Sale con |
|---|---|---|---|
| CUARENTENA, DANADO, IMPAR | Cuarentena del almacén (no es percha, no se vende) | Cuenta en esa ubicación | Volver a percha (Administrador), reclasificar o anular |
| PERDIDO | Ninguna | −1 al registrarlo | Recuperar en una percha (+1) |
| ANULADO | Ninguna | −1 al registrarlo | Final |

En una devolución, DESPACHADO pasa a EN_PERCHA o a un estado aislado (+1). En un cambio de talla, EN_PERCHA pasa a DESPACHADO (−1) para la línea del par devuelto.

## Stock y kardex
- Aislar y volver a percha usan `transfer` con dos asientos de suma cero: no cambian el total.
- Baja, recuperación, devolución y salida por cambio usan `adjustProductVariantStock`, con su nota (`PAR_PERDIDO`, `PAR_ANULADO`, `PAR_ENCONTRADO`, `DEVOLUCION`, `CAMBIO_SALIDA`).
- Una baja o una salida por cambio no puede dejar menos pares que los reservados en la percha.
- Los bloqueos siguen el orden actual: fila del QR y del par, luego cada variante de menor a mayor, y luego cada ubicación.

## Devolución y escaneos
Al devolverse un par, su escaneo de alistamiento del pedido original se borra para que el QR pueda alistarse otra vez. El historial del par conserva la línea del pedido. El pedido ya está enviado, así que ese conteo de escaneos no se vuelve a exigir.

## Conteo cíclico
- Un conteo abierto por percha (índice único parcial). Varias personas pueden escanear el mismo conteo.
- Las diferencias se calculan al consultarlo: lo leído contra los pares EN_PERCHA registrados en la percha.
- Al aplicar se recalculan con las filas bloqueadas. Lo que cambió durante el conteo o está reservado queda en `result.skipped`, sin aplicarse.
- Los pares sin QR de la percha se informan: no se pueden comprobar escaneando.
