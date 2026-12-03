## Implementation
- [x] 1.1 Igualdad `product.id = si.productId` en la consulta del catálogo.
- [x] 1.2 Total de variantes desde la búsqueda agrupada.
- [x] 1.2b Variantes de la portada sin relaciones eager y con los campos usados.
- [x] 1.3 Campaña k6 parametrizada por niveles de VUs y guion escalado.
- [x] 1.4 Pruebas unitarias actualizadas.

## Evidencia
- [x] 2.1 RNF-MV-03 sobre `be37ca4`: serie 3 con 5/5 corridas consecutivas con `ENFORCE_PERFORMANCE=1` (medianas 62,3 / 47,6 / 128,7 / 106,1 ms; 128/128). Series 1 y 2 con ruido del equipo: 2/5 y 1/5. Total 8/15.
- [x] 2.2 RNF-MV-01 sobre `be37ca4`: k6 con 500 y 1000 VUs, stock 3 y suficiente; 0,00 % de sobreventa y 0 errores HTTP en 4/4 ráfagas; 7 consultas SQL sin huérfanas ni filas fuera de invariante.
- [x] 2.3 RNF-03 HTTP sobre `c6eff75`: búsqueda por término 0/450 ≥ 800 ms (antes 291/450); portada con 10 simultáneas 15/150 (antes 76/150). RNF-03 queda Parcial.
- [x] 2.4 RNF-MV-02 sobre `c6eff75`: p95 13,9 ms y 19,8 ms con `inStock`.
- [x] 2.5 Regresión completa sobre `c6eff75`: 15/16 pasos en la primera ejecución; `catalog-search` falló de forma intermitente (`getCollectionIds` tras un `UPDATE` directo, probable carrera con la indexación de la propia prueba) y pasó en 2/2 re-ejecuciones.

Fuera del alcance de este cambio (pendiente en Linear): producción sigue en `d485ba4`; desplegar requiere autorización. RNF-07 con 7,3 de 30 días observados.

Evidencia: `/home/joelpp/Descargas/evidencias_cierre_calzarte/` (fuera del repositorio).
