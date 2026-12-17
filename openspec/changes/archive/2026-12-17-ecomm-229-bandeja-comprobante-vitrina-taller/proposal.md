## Why

- El comprobante del paso 5 se cargaba con un campo de archivo simple: no mostraba el avance de la lectura ni de la compresión, ni permitía soltar el archivo.
- El carrito lateral vacío y la pila de avisos vacía eran un texto suelto.
- Sin conexión, la tienda fallaba en silencio al navegar o al enviar.
- La página del taller pasaba del encabezado a «Sobre el taller» sin mostrar sus modelos.

## What Changes

- Bandeja de carga del comprobante: zona para soltar o buscar el archivo, tarjeta con tipo, nombre, avance, compresión, reintento y botón para retirar.
- Bolsa vacía ilustrada en el carrito lateral y campana dormida en la pila de avisos del comprador.
- Aviso «Sin conexión a internet» con botón para reconectar, que se retira al volver la red.
- Vitrina de modelos del taller bajo el encabezado, en un orden distinto en cada carga.

## Impact

- Capacidad: `storefront-shopping`.
- Código: `apps/storefront`. Sin cambios en el servidor, en las reglas de tipo y tamaño del comprobante ni dependencias nuevas.
