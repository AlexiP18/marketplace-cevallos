## Implementación
- [x] 1.1 El identificador del registro sigue al nombre comercial al escribirlo, editarlo, pegarlo o borrarlo.
- [x] 1.2 Aviso arriba a la derecha con los errores del registro, y salto al paso y al campo.
- [x] 1.3 Espera con cuenta regresiva tras «Demasiados intentos», con los minutos y segundos que indica la API.
- [x] 1.4 Comprobante de un solo archivo; las imágenes se comprimen en el navegador.
- [x] 1.5 Buscador y filtros en las listas de Pagos y despacho.

## Verificación
- [x] 2.1 Pruebas de la tienda y del servidor, tipos, ESLint, build y `upgrade:validate`.
- [x] 2.2 Rechazo del límite contra la API local: mensaje con minutos y `extensions.retryAfterSeconds`.
- **Pendiente (2.3):** Revisión en el navegador del registro, del comprobante con una foto pesada y de los filtros de Pagos y despacho.
