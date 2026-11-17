import assert from 'node:assert/strict';
import {readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const root = path.join(import.meta.dirname, '..', '..');
const baselineFile = path.join(import.meta.dirname, 'hardcoded-text.baseline.json');
const TEXT_ATTRIBUTES = new Set(['placeholder', 'aria-label', 'title', 'alt', 'label']);

async function sourceFiles(directory) {
    const files = [];
    for (const entry of await readdir(directory, {withFileTypes: true})) {
        const file = path.join(directory, entry.name);
        if (entry.isDirectory()) files.push(...await sourceFiles(file));
        else if (entry.name.endsWith('.tsx')) files.push(file);
    }
    return files;
}

// Una palabra de 3+ letras (con tilde o eñe incluidas) distingue texto de símbolos, números o identificadores.
const hasWords = value => /\p{L}{3,}/u.test(value.replace(/&[a-z]+;/g, ''));

function hardcodedTexts(source, file) {
    const found = [];
    const visit = node => {
        if (ts.isJsxText(node) && hasWords(node.text)) found.push(node.text.trim());
        if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.text) && node.initializer && ts.isStringLiteral(node.initializer) && hasWords(node.initializer.text)) {
            found.push(`${node.name.text}="${node.initializer.text}"`);
        }
        ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    return found;
}

async function currentCounts() {
    const counts = {};
    for (const file of await sourceFiles(path.join(root, 'src'))) {
        const relative = path.relative(root, file).replace(/\\/g, '/');
        // Los primitivos de shadcn/Base UI son genéricos y no llevan texto propio del producto.
        if (relative.startsWith('src/components/ui/')) continue;
        const texts = hardcodedTexts(await readFile(file, 'utf8'), file);
        if (texts.length) counts[relative] = texts.length;
    }
    return counts;
}

// El texto visible debe salir de los mensajes de es/en/de. Esta prueba es un «trinquete»: la cantidad de
// literales por archivo no puede crecer. Al traducir uno, regenera la línea base con
// UPDATE_I18N_BASELINE=1 npm test y confirma que el número bajó.
test('no se añade texto visible fijo en los componentes', async () => {
    const counts = await currentCounts();
    if (process.env.UPDATE_I18N_BASELINE) {
        await writeFile(baselineFile, JSON.stringify(counts, null, 2) + '\n');
        return;
    }
    const baseline = JSON.parse(await readFile(baselineFile, 'utf8'));
    const regressions = Object.entries(counts)
        .filter(([file, count]) => count > (baseline[file] ?? 0))
        .map(([file, count]) => `${file}: ${count} literales (línea base ${baseline[file] ?? 0})`);
    assert.deepEqual(regressions, [], 'Hay texto fijo nuevo: usa useTranslations/getTranslations y añade la clave en es, en y de.');
});

test('la línea base no conserva archivos ya traducidos', async () => {
    const counts = await currentCounts();
    const baseline = JSON.parse(await readFile(baselineFile, 'utf8'));
    const stale = Object.entries(baseline)
        .filter(([file, count]) => (counts[file] ?? 0) < count)
        .map(([file, count]) => `${file}: línea base ${count}, actual ${counts[file] ?? 0}`);
    assert.deepEqual(stale, [], 'Reduce la línea base con UPDATE_I18N_BASELINE=1 para que no se pueda volver a empeorar.');
});
