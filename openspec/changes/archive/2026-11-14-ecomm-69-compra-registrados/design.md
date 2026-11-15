## Autoridad
- `DefaultGuestCheckoutStrategy({ allowGuestCheckouts: false, allowGuestCheckoutForRegisteredCustomers: false })`. La segunda opción también impide que alguien sin sesión use el correo de un cliente existente para asignarle un pedido.
- Un pedido sin cliente no pasa a `ArrangingPayment` (proceso por defecto de Vendure). Tampoco puede reservar stock: `CheckoutStockService` exige `customerId`. Por eso no se agregó otra regla en el servidor.
- Un invitado aún puede crear un carrito anónimo llamando directamente a la API. No reserva existencias (la reserva empieza al confirmar cliente y envío) y Vendure lo une al carrito de la cuenta cuando la persona inicia sesión.

## Tienda
- `addToCart` y `addCatalogItems` consultan `getActiveCustomer()` antes de cualquier mutación. Sin cliente devuelven `{ requiresLogin: true }`. Así el carrito no se crea y el modal se abre incluso si la interfaz no sabía que la sesión había vencido.
- `useLoginRequired()` (en `features/authentication`, módulo público) entrega `requireLogin()` y el modal. Los enlaces apuntan a `/sign-in` y `/register` con `redirectTo` igual a la ruta actual sin prefijo de idioma, más su query, para conservar la talla y el color elegidos. El inicio de sesión ya valida que `redirectTo` sea una ruta interna.
- El checkout redirige a `/sign-in?redirectTo=/checkout` antes de cargar datos. El paso de contacto para invitados queda sin uso; se conserva por ahora para no mezclar una limpieza con el cambio de comportamiento.

## Riesgos
- Al registrarse hay que verificar el correo antes de poder entrar. El registro conserva `redirectTo` hasta la página de verificación pendiente y su enlace para iniciar sesión (`register/actions.ts`, `verify-pending`). El recorrido completo, con el correo de verificación, no se probó.
