## Why
Revisión del 2026-12-07 (ECOMM-198):
- En el registro de talleres, el error de un celular ya registrado no lleva al campo que lo tiene.
- El botón «Guía de inicio» solo está en Mi almacén y no dice cuánto falta.
- Mi almacén y Página en la tienda usan casillas donde corresponden interruptores; el logo solo se cambia en Mi almacén.
- El enlace al catálogo mayorista de la página del taller repite el catálogo que la misma página ya muestra.
- En Envíos:
  - las pestañas ocupan dos filas;
  - el bloque «Tu origen y peso por par» duplica el peso de cada producto;
  - la calculadora es difícil de leer;
  - una cooperativa de bus nueva se ofrece sola en todos los almacenes;
  - el tiempo de la entrega propia es texto libre.
- En Productos, las variantes se crean de una en una y el stock se ingresa en otra página.

## What Changes
- Registro: el número del error se lee completo, con espacios, y se busca entre los cuatro celulares del formulario.
- Guía de inicio:
  - botón «Guía de inicio · N de 8» en la barra superior del almacén;
  - cada paso se marca según los datos del almacén;
  - el botón desaparece con los pasos obligatorios hechos, y la guía sigue en «Recorridos»;
  - el paso 5 explica el bloque «Peso».
- Mi almacén: interruptores para modalidades de cobro, billeteras y cuenta secundaria.
- Página en la tienda:
  - logo del negocio;
  - interruptores en el horario;
  - acciones debajo de la vista previa;
  - sin el enlace al catálogo mayorista (tampoco en la tienda).
- Envíos:
  - pestañas en una fila;
  - sin el bloque de origen y peso;
  - calculadora en dos columnas con «Envías desde» y el peso del producto elegido;
  - cooperativas de bus que cada almacén habilita, con migración que conserva las ofrecidas;
  - tiempo de entrega de una lista.
- Productos:
  - «Fotos» en la columna principal;
  - «Gestionar variantes» como tabla de combinaciones a ancho completo, con cantidades por talla, subtotales, resumen e ingreso a una percha al guardar.

## Capabilities
### Modified Capabilities
- `seller-management`: celular repetido en el registro, guía de inicio con progreso, interruptores y logo en la página del taller.
- `storefront-shopping`: página del taller sin enlace al catálogo mayorista.
- `warehouse-shipping`: calculadora, origen sin peso del almacén, cooperativas de bus a habilitar y tiempo de entrega por opciones.
- `footwear-variants-inventory`: tabla de combinaciones con ingreso a percha.
