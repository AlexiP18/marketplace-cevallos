## Why
ECOMM-148: https://linear.app/joel-penaloza/issue/ECOMM-148

- Los resultados de las acciones del dashboard aparecían como texto debajo de cada formulario. Se perdían y no se cerraban.
- Al aprobar un pago se abría el modal «Pago confirmado», aunque lo había aprobado el mismo usuario.
- El despacho admitía varios documentos del mismo tipo.

## What Changes
- **Mensajes flotantes:**
  - un ajuste al bundle (`toaster-top-right`) coloca los avisos (sonner) arriba a la derecha, con colores por tipo y botón para cerrar, y los cierra solos (5 s; los de error, 8 s);
  - `shared/dashboard/action-toast.ts` (`showActionToast` y `useActionToast`) reemplaza los avisos de resultado en Pagos y despacho, Bodega → Recepción, Mi almacén, Tabla de tallas, Usuarios del almacén, datos personales, contraseña, billeteras, Cloudinary, Etiquetas, Soporte, Reseñas, Notificaciones, perfil del vendedor, instituciones, logo y la matriz de variantes;
  - los errores de carga y las validaciones de campo siguen en la página;
  - Envíos se convierte con su rediseño (ECOMM-150) y Alistamiento con el suyo (ECOMM-149).
- **Avisos en vivo:**
  - el modal queda para compras nuevas y comprobantes por revisar;
  - «Pago confirmado» (PayPal u otro usuario) es un mensaje flotante con «Ver pedido»;
  - si el usuario acaba de aprobar ese pago en la pestaña (`handled-orders.ts`), no se repite.
- **Documentos:**
  - uno de cada tipo por pedido: el servicio lo valida, y el índice único `UQ_warehouse_dispatch_document_order_kind` (migración `1791779500000`) lo asegura ante dos subidas a la vez;
  - la sección muestra un espacio por tipo, para adjuntar o quitar.

## Impact
- **Datos:** la tabla de documentos aún no está en producción, y en desarrollo no había repetidos.
