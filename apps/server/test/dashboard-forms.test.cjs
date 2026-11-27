const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../src/plugins');
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : /\.tsx$/.test(entry.name) && file.includes(`${path.sep}dashboard${path.sep}`) ? [file] : [];
});

// ECOMM-108: el Button del dashboard (Base UI) es type="button" por defecto. Dentro de un <form onSubmit>, un Button
// sin type="submit" no envía el formulario: «Guardar comprobante» y «Confirmar despacho» no hacían nada.
test('cada formulario de las pantallas propias tiene un botón que lo envía', () => {
    const problems = [];
    for (const file of files(root)) {
        const source = fs.readFileSync(file, 'utf8');
        for (const match of source.matchAll(/<form\b[^>]*onSubmit/g)) {
            const body = source.slice(match.index, source.indexOf('</form>', match.index));
            const submits = /<Button\b[^>]*type="submit"|<button\b(?![^>]*type="button")/.test(body);
            if (!submits) problems.push(`${path.relative(root, file)}:${source.slice(0, match.index).split('\n').length}`);
        }
    }
    assert.deepEqual(problems, [], 'formularios sin botón de envío');
});

test('Pagos y despacho envía el comprobante y el despacho, y muestra el resultado junto a los botones', () => {
    const page = fs.readFileSync(path.join(root, 'warehouse/dashboard/dispatch-page.tsx'), 'utf8');
    assert.match(page, /<Button type="submit" disabled=\{busy\}>\{busy \? 'Guardando…' : 'Guardar comprobante'\}<\/Button>/);
    assert.match(page, /<Button type="submit"[^>]*>[^<]*Confirmar despacho/);
    // ECOMM-148: el resultado de cada acción ya no va debajo de los botones: es un mensaje flotante arriba a la derecha.
    assert.match(page, /try \{ await run\(\); await refetch\(\); if \(success\) showActionToast\(success, 'success'\); return true; \}/);
    assert.match(page, /catch \(error\) \{ showActionToast\(errorText\(error\), 'error'\); return false; \}/);
    assert.doesNotMatch(page, /\{notice\}/);
});
