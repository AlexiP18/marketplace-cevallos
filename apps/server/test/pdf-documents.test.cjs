const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

/**
 * Empaqueta los documentos PDF del dashboard (JSX con componentes de pdfcn) y los renderiza con Forme en Node
 * (ECOMM-86). Devuelve el PDF y el texto de cada página según el diseño de Forme.
 */
let modules;
async function load() {
    if (modules) return modules;
    const entry = `export { StatisticsReportPdf } from ${JSON.stringify(path.join(root, 'src/plugins/shared/dashboard/statistics-report-pdf.tsx'))};
export { DeliveryNotePdf } from ${JSON.stringify(path.join(root, 'src/plugins/warehouse/dashboard/delivery-note-pdf.tsx'))};
export { columnFractions, pdfMetadata } from ${JSON.stringify(path.join(root, 'src/plugins/shared/dashboard/pdf/report-layout.ts'))};
export { jsx } from 'react/jsx-runtime';`;
    const result = await esbuild.build({
        stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node',
        jsx: 'automatic', external: ['@formepdf/*', 'react', 'react/*'], logLevel: 'silent',
    });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calzarte-pdf-'));
    const file = path.join(dir, 'documents.mjs');
    // El módulo empaquetado resuelve react y Forme desde apps/server.
    fs.writeFileSync(file, result.outputFiles[0].text.replace(/from "(react|react\/jsx-runtime|@formepdf\/react)"/g, (_, name) => `from ${JSON.stringify(pathToFileURL(require.resolve(name, { paths: [root] })).href)}`));
    const documents = await import(pathToFileURL(file).href);
    const core = await import(pathToFileURL(require.resolve('@formepdf/core', { paths: [root] })).href);
    modules = { ...documents, core };
    return modules;
}

const lines = element => [...(element.nodeType === 'TextLine' && element.textContent ? [element.textContent] : []), ...element.children.flatMap(lines)];
async function render(element) {
    const { core } = await load();
    const { pdf, layout } = await core.renderDocumentWithLayout(element);
    // Busca el texto en el PDF final: el diseño deja vacíos los marcadores de «Página X de Y».
    const pdfHas = async (text, page) => (await core.findTextRegions(pdf, [{ pattern: text, pattern_type: 'Literal', ...(page === undefined ? {} : { page }) }])).length > 0;
    return { pdf, pdfHas, pages: layout.pages.map(page => page.elements.flatMap(lines).join('\n')) };
}

test('las columnas se reparten según su contenido, sin aplastar ninguna (ECOMM-86)', async () => {
    const { columnFractions } = await load();
    const fractions = columnFractions(['Código', 'Modelo', 'Stock'], [['HN-05', 'Zapatilla Running Air con suela de EVA y capellada sintética', 12]]);
    assert.equal(fractions.length, 3);
    assert.ok(Math.abs(fractions.reduce((sum, value) => sum + value, 0) - 1) < 0.001);
    assert.ok(fractions[1] > fractions[0] && fractions[1] > fractions[2], 'el modelo es la columna más ancha');
    assert.ok(Math.min(...fractions) / Math.max(...fractions) >= 0.2, 'ninguna columna queda menor que 0,6 del promedio frente a 3 veces');
    assert.deepEqual(columnFractions([], []), []);
});

test('el informe estadístico pagina tablas largas, repite el encabezado y numera las páginas', async () => {
    const { StatisticsReportPdf, jsx } = await load();
    const report = {
        title: 'Inventario y reposición', channel: 'nike', period: '2026-10-01 al 2026-10-28', scope: 'Canal',
        metrics: [['Variantes', 200], ['Pares vendidos', 1234]],
        sections: [{ title: 'Existencias por talla', columns: ['Producto', 'Talla', 'Stock disponible'], rows: Array.from({ length: 200 }, (_, index) => [`Zapatilla niño añil ${index + 1}`, String(20 + (index % 25)), index]) },
            { title: 'Sin columnas', columns: [], rows: [] }, { title: 'Vacía', columns: ['A'], rows: [] }],
        note: 'La rotación se estima con las ventas del período.',
    };
    const { pdf, pages, pdfHas } = await render(jsx(StatisticsReportPdf, { report, generated: '16 nov 2026, 10:00' }));
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), '%PDF-');
    assert.ok(pages.length > 3, `${pages.length} páginas`);
    assert.match(pages[0], /CalzArte · Informe/i);
    assert.match(pages[0], /Inventario y reposición/);
    assert.match(pages[0], /Período[\s\S]*2026-10-01 al 2026-10-28/);
    assert.match(pages[0], /Resumen[\s\S]*Pares vendidos[\s\S]*1234/);
    for (const [index, text] of pages.entries()) {
        assert.match(text, /Producto\nTalla\nStock disponible/, `encabezado de la tabla en la página ${index + 1}`);
        assert.ok(await pdfHas(`Página ${index + 1} de ${pages.length}`, index), `número de la página ${index + 1}`);
    }
    assert.match(pages.join('\n'), /Zapatilla niño añil 200/, 'la última fila y los caracteres del español');
    assert.match(pages.at(-1), /Sin datos para los filtros seleccionados\.[\s\S]*La rotación se estima/);
    assert.doesNotMatch(pages.join('\n'), /Sin columnas/, 'las secciones sin columnas se omiten');
});

test('la nota de entrega lleva cliente, envío, pares, total y firma de recepción', async () => {
    const { DeliveryNotePdf, jsx } = await load();
    const note = {
        code: 'ENT-0042', date: '2026-11-16', workshop: 'nike',
        order: { code: 'EJAD8DVHF3MW4LJS', customer: 'Paola Ortiz', email: 'paola.ortiz@calzarte.test', address: 'Av. Principal 123, Cevallos, Tungurahua', total: '$143,00' },
        carrier: 'Servientrega', trackingCode: 'SV-998877',
        lines: [{ sku: 'NK-RUN-38', name: 'Zapatilla Running Air Negro / Blanco 38', quantity: 1, total: '$71,50' }, { sku: 'NK-RUN-39', name: 'Zapatilla Running Air Negro / Blanco 39', quantity: 1, total: '$71,50' }],
    };
    const { pages, pdfHas } = await render(jsx(DeliveryNotePdf, { note, generated: '16 nov 2026, 10:00' }));
    assert.equal(pages.length, 1);
    const text = pages[0].replace(/,\n/g, ', ');
    for (const expected of ['Nota de entrega', 'ENT-0042', 'Paola Ortiz', 'Av. Principal 123, Cevallos, Tungurahua', 'Servientrega', 'SV-998877', 'EJAD8DVHF3MW4LJS',
        'SKU\nVariante\nCantidad\nImporte', 'NK-RUN-39', 'Total del pedido', '$143,00', 'Recibí conforme (nombre y cédula)']) {
        assert.ok(text.includes(expected), expected);
    }
    assert.ok(await pdfHas('Página 1 de 1'));
    assert.match(text, /Total del pedido\n2\n\$143,00/, 'el total suma los pares');
});

test('los metadatos del PDF quedan en ASCII por una limitación de Forme 0.25', async () => {
    const { pdfMetadata } = await load();
    assert.equal(pdfMetadata('Inventario y reposición'), 'Inventario y reposicion');
    assert.equal(pdfMetadata('CalzArte — GAD Cevallos HUB'), 'CalzArte - GAD Cevallos HUB');
    assert.equal(pdfMetadata('nike · 2026-10-01 al 2026-10-28'), 'nike - 2026-10-01 al 2026-10-28');
});

test('el dashboard genera los PDF con Forme en el navegador y ya no usa jsPDF', () => {
    const renderer = read('src/plugins/shared/dashboard/pdf/render-pdf.ts');
    assert.match(renderer, /import\('@formepdf\/core\/worker'\), import\('@formepdf\/core\/pkg-web\/forme_bg\.wasm\?url'\)/);
    assert.match(renderer, /await core\.init\(wasm\.default\)/);
    const statistics = read('src/plugins/statistics/dashboard/statistics-page.tsx');
    assert.match(statistics, /renderPdfBlob\(<StatisticsReportPdf report=\{document\} \/>\)/);
    assert.match(statistics, /frame\.print\(\)/);
    const dispatch = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(dispatch, /renderPdfBlob\(<DeliveryNotePdf note=\{\{/);
    for (const file of ['src/plugins/statistics/dashboard/statistics-page.tsx', 'src/plugins/warehouse/dashboard/dispatch-page.tsx', 'src/plugins/shared/dashboard/statistics-report-pdf.tsx']) {
        assert.doesNotMatch(read(file), /jspdf|jsPDF/, file);
    }
    const pkg = JSON.parse(read('package.json'));
    assert.equal(pkg.dependencies['@formepdf/core'], '0.25.0', 'la versión que probó pdfcn');
    assert.equal(pkg.dependencies['@formepdf/react'], '0.25.0');
    assert.ok(fs.existsSync(path.join(root, 'src/plugins/shared/dashboard/pdf/pdfcn/LICENSE')), 'licencia MIT de pdfcn');
});
