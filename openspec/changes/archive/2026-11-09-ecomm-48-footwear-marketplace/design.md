# Design

## Context

La consulta devtools_graph dirige al MOC Frontend & UI; sus fichas no están
indexadas individualmente, por lo que se consultan las notas fuente enlazadas.
El MR !4 ya contiene una primera adaptación y galería accesible; se conserva su
funcionamiento y se integra main con el flujo de entrega vigente.

## Decisions

- Impeccable guía una composición de compra operativa, usando PRODUCT.md y un
  contrato de superficie. Cabecera tinta, acento miel y superficies claras con
  jerarquía consistente y equivalente oscuro; imágenes y productos de Vendure.
- shadcn/Base UI mantiene controles, foco y diálogos. Embla y Motion existentes
  resuelven galería y feedback contextual, respetando movimiento reducido.
- Favoritos en este dispositivo: se persisten únicamente identificador, nombre
  y slug. Los datos almacenados se validan; no se persisten precios ni stock.
  Se mantienen funcionales sin almacenamiento persistente cuando el navegador lo bloquea.
- Sonidos CC0 de soundcn y su motor Web Audio sin nuevas dependencias. Audio
  desactivado por defecto y preparado solo mediante interacción; nunca bloquea
  acciones de compra si el navegador no puede reproducirlo.
- Español es el idioma inicial, con registros y claves equivalentes en en/de/es.
  Los contenidos comerciales siguen usando los datos y traducciones del backend.
- UI y preferencias quedan en sus dominios; precio, stock, reserva, permisos y
  confirmación de compra permanecen en el servidor. No se inventan valoraciones,
  descuentos, vendedores, disponibilidad ni condiciones de envío.

## Validation

Pruebas de preferencias y traducciones, upgrade:validate, suite existente, lint,
tipos y build. Revisión visual e interactiva en escritorio, móvil y anchura del
usuario, incluyendo teclado, modo oscuro, movimiento reducido y audio voluntario.
No se completan compras ni se cobran pagos durante la comprobación.
