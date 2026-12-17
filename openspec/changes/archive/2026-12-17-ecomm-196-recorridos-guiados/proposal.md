## Why
Un almacenista recién registrado no sabe dónde está cada función del dashboard. La guía de bienvenida de ECOMM-195 dice qué configurar, pero no señala los elementos en la pantalla. El usuario pidió tooltips secuenciales y pasos interactivos sobre la interfaz real, usando una herramienta reconocida (ECOMM-196).

## What Changes
- Recorridos guiados con driver.js 1.14 (MIT, sin dependencias). Se descartaron:
  - Shepherd.js e Intro.js: AGPL-3.0 o licencia comercial de pago.
  - React Joyride: MIT, pero solo funciona dentro de React, y hay que resaltar elementos de Vendure que no controlamos.
- Cinco recorridos:
  - «Conoce tu panel»: menú, campana de avisos y menú «Recorridos».
  - «Mi almacén».
  - «Crear un producto»: paso interactivo «Agregar color».
  - «Pagos y despacho»: paso interactivo «Despacho».
  - «Recepción y perchas».
- Cada paso resalta un elemento real, marcado con `data-tour`. Un elemento que no está a la vista se salta (permisos, página sin datos, menú cerrado en el celular).
- La primera vez que alguien del almacén entra a una página con recorrido, se le ofrece con un aviso. Si lo cierra antes de terminar, no se le vuelve a ofrecer solo.
- Menú «Recorridos» en la barra superior, que marca los recorridos ya vistos.
- En la guía de bienvenida: «Recorrer el panel» y «Mostrarme cómo».
- Nada de esto aparece para el superadministrador.
- Accesibilidad: teclado (flechas y Esc), foco visible, botones de 32 px, colores del tema con modo oscuro, y sin animaciones con «reducir movimiento».

## Capabilities
### Modified Capabilities
- `admin-platform`: recorridos guiados del dashboard del almacén.

## Impact
- Dependencia nueva del servidor: `driver.js` ^1.14.0 (MIT), que entra solo en el bundle del dashboard.
- `shared/dashboard/guided-tour.ts`, `guided-tour-model.ts` y `guided-tour.css`.
- `multivendor/dashboard/warehouse-tours.ts`, `warehouse-guided-tours.tsx`, `index.tsx` (proveedor y barra) y `warehouse-welcome.tsx`.
- Atributos `data-tour` en:
  - `seller-profile-edit.tsx` y `my-warehouse.tsx`;
  - `product-color-combinations-input.tsx` y `product-pricing-input.tsx`;
  - `dispatch-page.tsx` y `receipts-view.tsx`.
- El progreso de cada persona se guarda en `localStorage` del navegador. No hay migraciones ni cambios en la API.
