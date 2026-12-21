## Context

La identidad de la tienda está en `apps/storefront/DESIGN.md`: líneas técnicas, papel, tinta, terracota y fotos completas del calzado. Los encabezados de ECOMM-88 y ECOMM-244 no la usan. Las fotos del catálogo son de estudio, con fondo blanco y márgenes distintos en cada una.

## Goals / Non-Goals

**Goals:** tres encabezados que solo tengan sentido en esta tienda, hechos con su calzado, su pueblo y sus cajas; productos a la vista en la primera pantalla del celular; los errores móviles de la auditoría corregidos.

**Non-Goals:** cambiar la cuadrícula de productos, la página de cada taller, el registro (ECOMM-213 y 228) ni el inicio más allá de sus errores; un mapa interactivo; quitar el fondo de las fotos en el servidor de imágenes.

## Decisions

- **Percha en lugar de panel.** Una franja del papel de la categoría, una línea de tinta de 2 px y, apoyados en ella, el título y los zapatos. Las subcategorías dejan de ser píldoras: son los zapatos. Las cifras dejan de ser cajas: son una oración.
- **Medir la foto en el servidor de la tienda.** Para apoyar un zapato en la línea hay que saber dónde termina. `sharp` lee la foto a 320 px y una función pura (`shoe-box.ts`) devuelve la caja del calzado en porcentajes. El navegador recibe la foto normal y la posiciona con CSS; el blanco desaparece con `mix-blend-mode: multiply`. Medido en 20 de 21 modelos de la copia, de 5 a 20 ms cada uno; la restante responde 404.
- **Con caché y con salida.** La medida va en `'use cache'` por dirección de la foto, con tiempo límite de 4 s y solo para los servidores de fotos que la tienda ya admite. Si la foto no se puede medir, se muestra completa y sin recortar; si no existe, se usa otro modelo de la misma subcategoría.
- **Plano fijo, no un mapa incrustado.** Los trazos salen de OpenStreetMap y van en el código como SVG: sin peticiones a terceros, sin rastreo y sin costo. Las calles se resaltan con una función pura que busca su nombre completo en las direcciones que cada taller muestra. No hay un punto por taller porque las direcciones no tienen coordenadas.
- **Una etiqueta para los tres formularios de acceso.** `BoxLabel` dibuja la caja y la etiqueta; cada formulario pone sus celdas. La etiqueta es papel claro también en modo oscuro, como la pila de fotos del pie.
- **Valores del navegador al formulario.** `react-hook-form` arranca con sus valores iniciales y borra lo que ya estaba escrito. Un gancho (`useKeepTypedValues`) lee los campos al montar y los pasa al formulario. Cada formulario pone su acción del servidor en `action` (`useActionState`): si se envía antes de cargar, va por POST y la contraseña no llega a la dirección; con JavaScript, la validación del cliente llama a la misma acción. Con `cacheComponents`, Next.js responde a ese POST solo con las partes dinámicas de la página y el navegador la muestra en blanco; por eso, si la petición no trae la cabecera `Next-Action`, la acción redirige a la misma página con el código del error (`?error=`) o con `?sent=1`, y la página muestra su propio mensaje para ese código (`early-submit.ts`, `early-errors.ts`).
- **Sin fotos rotas donde la foto es el contenido.** La rueda del inicio y la vitrina de cada taller omiten el modelo cuya foto no carga, comprobado con la misma lectura que mide las fotos de la percha. Donde la foto acompaña un nombre (tarjetas, ficha, carrito, pedidos) se ve un ícono de calzado.
- **Sin cifras antes de tiempo.** El carrito del encabezado no muestra «0» mientras llega el carrito: sería falso si ya tiene pares.
- **Tamaños táctiles con `pointer-coarse`.** Los controles crecen a 44 px solo con pantalla táctil; con mouse se quedan como están.

## Risks / Trade-offs

- `mix-blend-mode` tiñe un poco el calzado muy claro con el color del papel → los papeles son claros y el modo oscuro los apaga sin oscurecerlos.
- Una foto con escena no se puede apoyar en la línea → se muestra enmarcada, completa.
- El plano cambia si cambian las calles → la fecha de los datos queda en el código y el plano se vuelve a generar con los mismos pasos.
- Si un taller escribe su dirección con otra grafía, su calle no se resalta → la función admite tildes, mayúsculas y las variantes conocidas.
- Un enlace con `?error=<código>` muestra ese mensaje de la página a quien lo abra (por ejemplo, cuenta bloqueada) → solo códigos de la lista de cada página y mensajes propios, nunca texto de la dirección; el siguiente envío lo reemplaza.
