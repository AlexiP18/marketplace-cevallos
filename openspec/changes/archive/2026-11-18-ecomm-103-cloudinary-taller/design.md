## Cuándo se sabe que una foto es de un producto
`createAssets` no indica para qué es la imagen: el dashboard la sube y después la asigna. Por eso todas las imágenes se suben al sistema. Al recibir `ProductEvent` o `ProductVariantEvent` (creado o actualizado), se programa un trabajo por producto, y solo si existe alguna cuenta de taller conectada.

## Traslado
1. Se cargan el producto, sus canales y sus imágenes.
2. Si pertenece a un único taller y ese taller tiene cuenta conectada, se procesa cada imagen que cumpla las tres condiciones:
   - es de tipo IMAGE;
   - aún no es `cuenta/…`;
   - no está protegida.
3. Se suben el original y la vista previa a `<carpeta>/<identificador>` en la cuenta del taller. Se usa `overwrite=false` y se acepta un archivo existente, por los reintentos.
4. Se actualiza la imagen con la condición `source = anterior`, por si dos trabajos coinciden.
5. Se programan las copias del sistema para borrarlas y se publica `AssetEvent('updated')`, que actualiza el índice de búsqueda.

**Imagen protegida:** está referenciada como logo, QR de billetera, foto personal o fondo de tienda, o está asignada a otro canal de taller.

## Identificador `cuenta/<cloud>/<ruta>`
Lleva el cloud name porque la entrega no necesita credenciales. Así una foto sigue viéndose aunque el taller cambie de cuenta o la desconecte. Ningún nombre del sistema empieza por `cuenta/`.

`MediaStorageStrategy` entrega y lee estos identificadores desde el CDN. Su `deleteFile` no hace nada: el borrado lo hace el servicio al recibir `AssetEvent('deleted')`, porque necesita las credenciales del taller.

## Si falla
La excepción de Cloudinary detiene el traslado de ese producto, y las fotos restantes se quedan en el sistema. El motivo se traduce a un mensaje para el taller (credenciales, límite, cuota, tamaño o red) y se guarda en `lastError`. El mensaje técnico va al registro del Worker.

El dashboard lo muestra en la página y como alerta, que se revisa cada 5 minutos. Un traslado correcto borra el aviso. No hay reintento automático: se reintenta al editar el producto.

## Cuenta del marketplace
Si un taller conectara la misma cuenta que `CLOUDINARY_URL`, la foto trasladada y su copia del sistema serían el mismo archivo, y el borrado diferido la eliminaría. Por eso se rechaza al conectar.

## Limitaciones conocidas
- **Fotos existentes:** no se trasladan al conectar la cuenta, sino al editar cada producto.
- **Al desconectar:** borrar después una foto trasladada no la elimina de la cuenta del taller. Queda registrado en el log.
