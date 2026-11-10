# Verificación de CalzArte — ECOMM-53

La entrega implementa catálogo técnico, filtros compartibles, compra B2C/B2B y comprobante propio. No certifica rendimiento bajo carga ni pagos reales. El MR y Linear contienen la evidencia de entrega en producción cuando finaliza su pipeline.

## Comprobaciones automáticas

- 35 pruebas de tienda: límites de arquitectura e idiomas, parámetros de URL, recomendación orientativa, curvas de 6/12, umbrales de stock, precios en unidades menores, reloj de reserva y audio sintetizado.
- 19 pruebas de bodega/comprobantes: validación de formato, importe, propietario y estado; recepción y despacho conservados.
- `catalog-search.integration.ts`, con `CATALOG_FUNCTIONAL_ONLY=1`, en PostgreSQL y Redis aislados: canales, publicación, filtros, stock real ante un índice incorrecto, reservas, umbral y paginación/conteo.
- `checkout-stock.integration.ts` en entorno aislado: retención, acceso por sesión, preparación, expiración idempotente, liberación y recuperación sin ampliar TTL. Carga HTTP de un comprobante PDF superior a 100 KB, rechazo de importe/firma/sesión inválidos y conservación del pago pendiente.
- Lint, tipos, validación de notas downstream y OpenSpec. Compilación de dashboard, servidor, Worker y storefront.

## Revisión de interacción

El navegador comprueba cambio de filtros sin reemplazar el documento y restauración con Atrás, idioma es/en/de con filtros conservados, asistente 220–295 mm y bloqueo de recomendaciones fuera del rango, cierre por Escape y retorno de foco. La vista demo no permite comprar ni adjuntar comprobantes reales.

Se comprobó añadir un par al carrito de una sesión local de QA, agrupación por Wonderland, contador inmediato al cambiar de uno a dos pares y a cero al retirar el producto. No se reservó stock ni se cobró en esa comprobación. La vista previa PDF muestra el documento local y permite descargarlo. La integración aislada verifica las escrituras de reserva y comprobante.

Se revisaron capturas claras y oscuras y anchos de 320, 390 y 1440 px: sin desplazamiento horizontal ni solapamiento de cabecera, con los botones visibles medidos a un mínimo de 44 px. La revisión comprueba tipografía Plus Jakarta Sans y fondo claro RGB(250, 248, 245). Los controles compartidos conservan su tamaño al renderizarse como disparadores de menús y diálogos.

## Límites

Sonido audible, vibración, ajuste físico de talla y comportamiento en un teléfono real requieren ese dispositivo y la tabla del fabricante; el seguimiento general de dispositivos/roles sigue en ECOMM-51. No se ejecutaron nuevas pruebas de rendimiento ni cobros por PayPhone/PayPal. Las medidas exactas, fotos por variante, certificaciones municipales y tarifas definitivas requieren datos publicados por sus responsables.
