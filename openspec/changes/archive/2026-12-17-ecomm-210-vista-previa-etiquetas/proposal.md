## Why

La vista previa de Etiquetas caía a veces con «Cannot read properties of null (reading 'pages')» y un PDF de 37 etiquetas tardaba unos 47 segundos.

- `MarketplaceFileService.status` leía el trabajo y después su estado. Si el PDF terminaba entre las dos lecturas, respondía «completado» con `result: null`.
- El dashboard enviaba todas las variantes del producto y el servidor consultaba cada una antes de encolar el trabajo.
- El Worker abría cada imagen incrustada por su URL `data:`, que jsdom recorre carácter por carácter, y dibujaba el lienzo tres veces por etiqueta.

## What Changes

- `status` vuelve a leer el trabajo cuando ya sabe que terminó o falló. El dashboard espera el resultado antes de mostrar el archivo.
- Solo se envían y consultan las variantes que llevan etiquetas.
- El Worker abre las imágenes incrustadas desde sus bytes y dibuja el lienzo una vez.

## Capabilities

Corrección sin cambio de requisitos: la etiqueta y el PDF son los mismos.

## Impact

Etiquetas, el Worker de archivos y el informe de Excel de Estadísticas, que usa la misma consulta. Sin migraciones ni cambios de API. Depende de ECOMM-209.
