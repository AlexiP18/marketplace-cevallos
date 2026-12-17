## 1. Implementación

- [x] 1.1 `openPlacement()` en `receipts-view.tsx`: sin percha activa no abre el modal; mensaje y foco en «Crea tu primera percha», o aviso de pedirlo a un administrador.
- [x] 1.2 `?pestana=ubicar` sin percha activa cierra el modal y avisa.
- [x] 1.3 Aviso de la página para almacén sin perchas o con todas inactivas, con «Crear una percha».
- [x] 1.4 Contraste de los mensajes flotantes en modo claro (`action-toast.ts`).

## 2. Verificación

- [x] 2.1 `test/ecomm242.test.cjs` (servidor y vista) y `ecomm209.test.cjs` ajustado: el modal de ubicar se monta con `noActiveShelf === false`.
- [x] 2.2 Tipos del dashboard y del servidor; `test:dashboard`.
- [x] 2.3 Copia aislada: administrador sin perchas, administrador con perchas inactivas y bodeguero sin permiso para crear; enlace guardado; crear la primera percha y abrir el modal.
- [x] 2.4 382 (oscuro), 385, 594 (oscuro), 669, 951 y 1280 px: sin desborde ni errores; axe solo marca la lista del menú lateral del SDK de Vendure.
