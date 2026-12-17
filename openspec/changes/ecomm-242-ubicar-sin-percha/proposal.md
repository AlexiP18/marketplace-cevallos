## Why

En Bodega → Recepción y perchas, sin perchas activas, «Ubicar cajas escaneando» y «Ubicar en perchas» abrían igual el modal de ubicar, con la lista de perchas vacía. El pedido (lote de ECOMM-241): «Se debe controlar que no me deje ubicar pares de calzado en las perchas hasta que se cree una».

Al verificarlo, axe marcó el contraste del mensaje flotante de error: 4,35:1 en modo claro, por debajo de 4,5:1. El de éxito queda en unos 4,3:1. Los dos usan los colores por tipo de sonner (ECOMM-148).

## What Changes

- Sin una percha activa, ubicar no abre el modal. Quien puede crear perchas va al formulario «Crea tu primera percha», con el foco en su primer campo; quien no puede lee que debe pedirlo a un administrador del almacén.
- Un enlace guardado a `?pestana=ubicar` tampoco abre el modal sin percha activa.
- El aviso de arriba de la página cubre también el caso de un almacén con perchas, todas inactivas, y lleva el botón «Crear una percha».
- En modo claro, el texto de los mensajes flotantes de éxito y de error se oscurece hasta superar 4,5:1.
- El servidor no cambia: ya rechazaba ubicar en una percha inexistente o inactiva.

## Impact

- Capacidades: `warehouse-operations` (requisito nuevo) y `admin-platform` («Mensajes de resultado flotantes»).
- Código: `warehouse/dashboard/receipts-view.tsx`, `warehouse/dashboard/shelves-panel.tsx` y `shared/dashboard/action-toast.ts`. Sin migraciones ni dependencias nuevas.
