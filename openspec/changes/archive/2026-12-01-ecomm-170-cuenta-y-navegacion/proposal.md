## Why
ECOMM-170: https://linear.app/joel-penaloza/issue/ECOMM-170

- Al restablecer la contraseña, la tienda dejaba la sesión iniciada en lugar de pedir ingresar con la nueva.
- «Cambiar contraseña» mostraba el error de Vendure en inglés («The provided credentials are invalid»).
- Un cliente con una compra en proceso podía cambiar los datos que el taller usa para verificar el pago y despachar.
- En /search, la barra de filtros dejaba un hueco arriba cuando la barra de menús se escondía.
- El bloque «Rango de talla» repetía «Ver tabla de tallas», que ya está en «Medir mi pie».

## What Changes
- **Restablecer la contraseña:** se cierra la sesión que abre Vendure y se va a «Ingresar» con un aviso.
- **Errores:** los de contraseña, correo y restablecimiento se traducen por su código (`auth-errors.mjs`).
- **Perfil con una compra en proceso:**
  - el servidor rechaza `updateCustomer` y `requestUpdateCustomerEmailAddress` de la Shop API (`CustomerProfileLockInterceptor`);
  - la página desactiva los formularios y enlaza el pedido (`activeCustomerPurchaseInProgress`).
- **/search:** el filtro usa `--header-offset` para su `top` y su alto.
- **Ficha:** se quita el botón y la tabla de tallas del bloque.

## Impact
- **Contratos:** query aditiva `activeCustomerPurchaseInProgress` en la Shop API.
- **Sin migraciones.**
