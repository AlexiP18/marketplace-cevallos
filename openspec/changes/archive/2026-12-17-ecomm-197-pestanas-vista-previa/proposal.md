## Why
Revisión del 2026-12-06 (ECOMM-197):
- El carrusel de talleres del inicio tiene un botón de pausa que el negocio no quiere.
- En el registro de talleres, el error de un campo corregido sigue visible hasta el siguiente «Siguiente».
- Mi almacén y el detalle del vendedor muestran muchos bloques seguidos.
- En «Página en la tienda»:
  - la vista previa no sigue el desplazamiento;
  - el horario repite su resultado en un bloque aparte;
  - las opciones de visibilidad son casillas sin icono.

## What Changes
- Inicio: se quita el botón de pausa del carrusel. Sigue deteniéndose con el mouse encima, con el foco o al mantenerlo pulsado, y no se anima con «reducir movimiento».
- Registro: al salir de un campo que muestra un error, se vuelve a validar y el mensaje desaparece si ya se corrigió. Un valor que el servidor rechazó conserva su error hasta que se cambie.
- Mi almacén (y la edición del superadministrador, que usa el mismo formulario) va en pestañas: Negocio, Tributación, Administrador y Cobros. Al guardar con un campo inválido, se abre su pestaña y se señala el campo.
- El detalle del vendedor va en pestañas: Negocio, Tributación, Administrador, Pagos y cuentas, Aceptaciones y Sistema.
- Página en la tienda:
  - La vista previa sigue el desplazamiento en pantallas anchas. Causa: el `overflow-x: hidden` de Vendure anulaba `sticky`; pasa a `overflow-x: clip` en esa página.
  - Se quita el bloque «Así se verá en tu página» del horario.
  - «Mostrar en la página» usa interruptores con icono y el texto «Visible» u «Oculto».

## Capabilities
### Modified Capabilities
- `storefront-shopping`: carrusel de talleres sin botón de pausa.
- `seller-management`: errores del registro al corregir un campo, datos del almacén y detalle del vendedor en pestañas, y vista previa de la página del taller.

## Impact
- Storefront:
  - `workshop-carousel.tsx`, `discovery.tsx`, `globals.css` y mensajes es, en y de;
  - `seller-registration-form.tsx` y `registration/form-errors.ts`;
  - nota `.upgrades/changes/seller-registration-blur-and-carousel.md`.
- Dashboard:
  - `seller-profile-edit.tsx`, `seller-profile-detail.tsx`;
  - `my-warehouse.tsx`, `my-warehouse.css`, `schedule-editor.tsx`;
  - `warehouse-tours.ts` (el paso «Cobros» de ECOMM-196 apunta a su pestaña).
- Sin migraciones ni cambios en la API.
