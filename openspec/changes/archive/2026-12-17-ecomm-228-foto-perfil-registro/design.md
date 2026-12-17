## Context

Vendure no tiene foto para el cliente. Un `Asset` sería visible por su URL pública y entraría en la biblioteca de medios del dashboard.

## Decisions

- **Tabla propia con los bytes.** `customer_avatar` guarda un WebP de 320 px (unos 20 KB) por cliente y se borra con el cliente. La foto solo se entrega por la Shop API a su dueño, como data URL.
- **Recorte en el navegador.** La foto elegida (hasta 5 MB) se encuadra en un lienzo; solo se envía el recorte de 320 px, de hasta 512 KB, dentro del límite de las Server Actions.
- **Validación en el servidor.** Tipo admitido, firma de los bytes que coincide con el tipo, tamaño, medidas de 64 a 4096 px y una nueva codificación con `sharp` que descarta los metadatos (ubicación GPS incluida). 20 intentos por hora y sesión.
- **Sin dependencias nuevas.** El arrastre de archivos usa la API del navegador y el zoom un `input type=range`, en lugar de `react-dropzone` y un slider externo.
- **Registro sin consulta de correo.** El original revisa si el correo está libre; aquí solo se marca el formato, para no revelar qué correos tienen cuenta.

## Risks / Trade-offs

- La foto viaja en la respuesta del perfil como data URL; con 320 px el peso es bajo.
- La foto solo se muestra en «Perfil»; el encabezado sigue con el ícono de cuenta.
