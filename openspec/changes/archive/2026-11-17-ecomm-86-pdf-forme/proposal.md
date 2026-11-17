## Why
ECOMM-86: https://linear.app/joel-penaloza/issue/ECOMM-86

- Los informes de Estadísticas y la «Nota de entrega» de Bodega (el recibo del pedido despachado) se generaban con jsPDF, posicionando a mano cada línea y calculando los saltos de página.
- Se pidió usar pdfcn (https://github.com/shadcn-labs/pdfcn) o Typst, y elegir el motor entre Takumi y Forme.

## Decisión
- **pdfcn sobre Forme:**
  - Forme es un motor nativo de PDF (Rust/WASM) con paginación propia, tablas con encabezado repetido, números de página, PDF/A y texto seleccionable.
  - Corre en el navegador y en Node.
  - pdfcn ofrece sus componentes (texto, tablas, pares clave-valor, secciones, números de página) en una base Forme.
- **Takumi:** está pensado sobre todo para imágenes (OG, PNG/WebP). Su salida PDF es más reciente y usa un subconjunto de CSS.
- **Typst:** obligaría a escribir las plantillas en otro lenguaje, fuera de React/TypeScript, y a sumar su binario o un WASM aparte.

## What Changes
- **Informes de Estadísticas:** pdfcn sobre Forme, A4 horizontal.
  - Encabezado con canal, período, alcance y fecha de generación.
  - Métricas en tarjetas.
  - Tablas con encabezado repetido en cada página y números a la derecha.
  - Pie con «Página X de Y».
  - La vista previa, la descarga y la impresión siguen igual.
- **Nota de entrega:** A4 vertical.
  - Taller, código y fecha.
  - Cliente y envío.
  - Tabla de pares con total.
  - Líneas de firma «Entregado por» y «Recibí conforme (nombre y cédula)».
- El PDF se genera en el navegador del dashboard. El motor (WASM, unos 7 MB) se descarga solo la primera vez que se genera un PDF.
- Se quita jsPDF. Las etiquetas siguen con PDFKit en el worker: no se pidieron y necesitan medidas exactas en mm.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `footwear-statistics`: formato del informe PDF.
- `warehouse-operations`: formato de la nota de entrega.

## Impact
- **Servidor (dashboard):**
  - `shared/dashboard/pdf/` contiene:
    - los componentes copiados de pdfcn con su licencia MIT;
    - tema, tabla y utilidades;
    - el renderizador del navegador.
  - Documentos: `shared/dashboard/statistics-report-pdf.tsx` (antes `.ts` con jsPDF) y `warehouse/dashboard/delivery-note-pdf.tsx`.
  - Páginas: `statistics-page.tsx` y `dispatch-page.tsx`.
  - Dependencias:
    - se agregan `@formepdf/core` y `@formepdf/react` 0.25.0 (exactas);
    - se agrega `esbuild` 0.25.12 en desarrollo, para las pruebas;
    - se quita `jspdf`.
  - Prueba `test/pdf-documents.test.cjs`, que reemplaza a `statistics-report-pdf.test.cjs`.
