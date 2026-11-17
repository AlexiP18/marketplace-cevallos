## Implementation
- [x] 1.1 Componentes de pdfcn (base Forme), tema, tabla con encabezado repetido y renderizador en el navegador.
- [x] 1.2 Informe de Estadísticas y nota de entrega con Forme; jsPDF eliminado.
- [x] 1.3 Pruebas, tipos, build y validación de OpenSpec.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-86 (MR !39).

## Evidence
- 1.1–1.2: `test/pdf-documents.test.cjs` (6 pruebas).
  - Informe de 200 filas:
    - más de 3 páginas A4 horizontales;
    - el encabezado de la tabla en todas las páginas;
    - «Página N de M» en cada una;
    - la última fila «Zapatilla niño añil 200»;
    - las secciones vacías indicadas y las que no tienen columnas omitidas.
  - Nota de entrega: una página, con todos los datos, el total y la firma.
- **Dashboard (jorgito, Nike):**
  - Estadísticas → «Generar informe PDF» genera «Resumen de ventas» en 1,4 s, con la vista previa en el diálogo (`application/pdf`, 80 KB);
  - el WASM se descargó una vez (6,7 MB).
  - Pagos y despacho → pedido F25DFD9KBEXVAS2J → «Descargar nota de entrega PDF» descarga `NE-6-F25DFD9KBEXVAS2J.pdf`: una página con cliente, envío, pares, total y firmas; `pdfinfo` muestra el título y el autor legibles.
  - Se probó primero en local con datos de prueba, antes de los datos reales: «Página 1 de 7» … «Página 7 de 7» con `pdftotext`, y tildes y ñ correctas.
- 1.3:
  - servidor: 206 pruebas, `check-types`, `check-types:dashboard` y `npm run build -w server` (el WASM sale como recurso aparte del dashboard);
  - `npm run spec:validate`.
- **No verificado:**
  - imprimir en una impresora física;
  - el servidor de producción sirviendo el `.wasm` con su tipo MIME. Si no lo sirve así, `wasm-bindgen` lo carga igual, de forma más lenta.
- Producción sin desplegar.
