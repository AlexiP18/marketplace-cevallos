## Qué se cuenta
Se cuenta `asset.fileSize` (el original guardado) de las imágenes asignadas al canal del taller. Las imágenes trasladadas a su Cloudinary (`cuenta/…`) no cuentan. Las vistas previas (máximo 1600 px) tampoco se suman, porque Vendure no guarda su tamaño; el cupo es una medida de lo que sube el taller, no del disco exacto.

Una imagen compartida por varios canales cuenta para cada uno.

## Dónde se aplica
`AssetStorageStrategy` no recibe el `RequestContext`. Por eso el cupo se comprueba en un interceptor antes de `createAssets` de la Admin API, con el canal activo:
- el marketplace (canal por defecto) no tiene cupo;
- un taller con Cloudinary conectado no se bloquea, porque sus fotos de productos salen del sistema en segundo plano.

El límite se comprueba antes de subir: la subida que cruza el 100 % se acepta y las siguientes se rechazan. No se conoce el tamaño del archivo hasta leer el flujo.

## Avisos
Desde el 80 % se sugiere Cloudinary en la página y en la campana del dashboard: aviso entre el 80 % y el 99 %, y error al 100 %. Por debajo de 1 GB las cantidades se muestran en MB.

## Liberar espacio al conectar Cloudinary
`save` publica `SellerMediaAccountConnectedEvent`. Su suscriptor se ejecuta cuando termina la transacción y programa un trabajo por cada producto vigente del taller. Así el Worker ya encuentra la cuenta guardada.
