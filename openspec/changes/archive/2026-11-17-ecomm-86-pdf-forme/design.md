## pdfcn y Forme
- **Componentes de pdfcn (commit 1f0cd8a), base Forme:**
  - copiados en `shared/dashboard/pdf/pdfcn/`, con la misma estructura y las rutas `@/registry/...` cambiadas por rutas relativas;
  - cada archivo indica su origen, y la carpeta incluye la licencia MIT;
  - se usan `Text`, `KeyValue`, `Section`, `PageNumber`, el proveedor de tema y los estilos de tabla.
  - No se usa el CLI de shadcn porque el dashboard no es un proyecto shadcn (`components.json`).
- **Versión de Forme:** fija en 0.25.0, la que pdfcn probó en su lockfile. Antes de 1.0 cada versión menor puede romper la API, así que se actualizará junto con pdfcn.
- **Tabla de pdfcn:** está hecha con `View` y no repite el encabezado al cambiar de página. `ReportTable` usa la tabla nativa de Forme (`Table`/`Row header`/`Cell`) con los estilos «line» de pdfcn:
  - el encabezado se repite en cada página;
  - las filas no se parten;
  - el ancho de cada columna depende de su texto (`columnFractions`, entre 0,6 y 3 veces el promedio).
- **Tema:** el proveedor de pdfcn fija el tema antes de serializar, por eso envuelve al componente que devuelve el `Document` (patrón de los bloques de pdfcn). Si envuelve a `Page`, el documento sale sin páginas.
- `calzarteTheme` parte de «professional», con el color de la marca y Helvetica, fuente estándar del PDF que cubre el español.
- **Metadatos:** Forme 0.25 escribe el título, el autor y el asunto en UTF-8 sin marcarlos, y los lectores muestran «reposiciÃ³n». `pdfMetadata` los deja en ASCII; el texto visible no tiene ese problema.

## Navegador
- **Por qué la entrada `worker`:** la entrada `browser` de Forme importa el WASM como módulo ES, y Vite no lo admite sin otro plugin. `render-pdf.ts` usa `@formepdf/core/worker`, inicia el motor con `init(url)` y obtiene la URL con `import …/forme_bg.wasm?url`.
- **Carga:** las dos importaciones son dinámicas. El WASM (6,9 MB) se descarga la primera vez que se genera un PDF y se reutiliza en las siguientes.
- **Impresión:** jsPDF usaba `autoPrint`. Ahora se imprime desde el iframe de la vista previa (`contentWindow.print()`), y si el navegador no lo permite se abre el PDF en otra pestaña.

## Pruebas
- La prueba empaqueta los documentos con esbuild (JSX automático) y los renderiza con Forme en Node (`renderDocumentWithLayout`).
- Comprueba con el diseño las páginas, los encabezados repetidos y el texto.
- Busca «Página X de Y» en el PDF final con `findTextRegions`, porque el diseño deja vacíos esos marcadores.
