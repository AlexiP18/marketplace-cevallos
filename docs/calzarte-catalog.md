# Catálogo CalzArte — GAD Cevallos HUB

ECOMM-53. La portada y `/es/storefront/catalogo` comparten el catálogo SSR e interactivo. `/en` y `/de` conservan sus controles traducidos. Los filtros `talla`, `material`, `suela`, `taller`, `q`, `stock`, `page` y `modo=b2b` se pueden compartir y restaurar con Atrás/Adelante.

## Compra y datos

Las tarjetas agrupan variantes reales por modelo, taller, material, color y suela. La curva suma seis o doce pares a precios vigentes; no configura descuentos ni condiciones de crédito. El servidor vuelve a comprobar el stock. La API multi-item nativa puede aceptar una parte: se informa el error y se pide revisar el carrito antes de reintentar.

El carrito agrupa por el taller asignado a la línea. La reserva requiere cliente, dirección y envío; se procesa por la cola existente. El reloj se calcula con `expiresAt` y `serverTime`, nunca se reinicia al abrir el carrito. El comprobante PNG/JPG/PDF de hasta 512 KB se conserva en memoria mientras se prepara, y se envía desde el checkout propio a sus subórdenes pendientes. Solo aparece si todos los talleres aceptan transferencia o Deuna. Su envío no aprueba el pago ni suspende el TTL: el taller debe validar la acreditación antes del vencimiento.

Las medidas de pie del asistente son aproximadas. Sin tablas de fabricante no hay equivalencia exacta en mm; para longitudes fuera de la recomendación EU34–44 se pide consultar. Una ubicación o fotografía ausente se señala explícitamente. No se atribuye certificación municipal si no hay un registro que la respalde.

## Diseño e interacción

Swiss Industrial Craft: alabastro `#FAF8F5`, borde `#E2DDD5`, carbono `#0F172A`, terracota `#A04018`/hover `#843210` y cobre `#C86428`. Plus Jakarta Sans para titulares, Inter para texto y JetBrains Mono para precios/códigos/relojes. Se mantienen los SVG de CalzArte sin alterarlos.

La rejilla 3/9 usa panel lateral en escritorio y hoja inferior en móvil. Botones táctiles de al menos 44 px; transiciones de 220 ms, skeleton cálido y reducción de movimiento. El botón de sonido habilita audio sintético y vibración compatibles. La preferencia empieza apagada y el fallo del dispositivo no impide comprar.

La barra muestra el tiempo observado de la consulta completa. No certifica una latencia GIN inferior a 50 ms. Stock y métricas se consultan nuevamente cada 30 segundos; una reserva siempre se valida en servidor.

## Previsualización y despliegue

Con API desconectada, desarrollo permite datos ilustrativos claramente identificados. Una preview de producción requiere `CALZARTE_PREVIEW_DEMO=true` y `APP_ENV=preview` o `VERCEL_ENV=preview`. Compras y comprobantes permanecen desactivados allí. Producción muestra un estado recuperable de conexión, sin inventar catálogo.

Las dos API GraphQL aceptan JSON de hasta 1 MB para transportar el archivo base64 de 512 KB; la validación de firma y tamaño sigue en Warehouse. No se introducen migraciones. El servidor y la tienda se despliegan juntos por el flujo protegido de GitLab/boxd. La comprobación funcional de reservas/comprobantes utiliza una copia aislada de PostgreSQL y un prefijo Redis independiente, sin modificar existencias reales ni cobrar.

La vista previa PDF usa el visor nativo, con descarga alternativa. No se coloca `sandbox` en ese iframe: [MDN documenta que bloquearía el visor PDF](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/General_embedding_technologies). El MIME de la vista local se fija a PDF; la firma y tamaño se comprueban al guardar en servidor.
