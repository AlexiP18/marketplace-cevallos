import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));
const fragment = (path, start, end) => {
    const source = read(path);
    const from = source.indexOf(start);
    assert.ok(from >= 0, `${start} existe en ${path}`);
    return source.slice(from, source.indexOf(end, from) + end.length);
};
const load = async code => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(code, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);

test('ECOMM-229: la vitrina del taller va bajo el encabezado, con modelos al azar y solo con dos o más', () => {
    const page = read('features/seller/workshops/routes/detail-page.tsx');
    const at = page.indexOf('<WorkshopShowcase');
    assert.ok(at > page.indexOf('</header>'), 'bajo el encabezado');
    assert.ok(at < page.indexOf('{(about || schedule) && <section'), 'antes de «Sobre el taller»');
    const data = read('features/seller/workshops/showcase.tsx');
    assert.match(data, /take: 24, skip: 0, groupByProduct: true, workshop: slug/);
    assert.match(data, /if \(items\.length < 2\) return null;/);
    assert.match(data, /'use cache';/);
    const showcase = read('components/ui/product-hover-showcase.tsx');
    assert.match(showcase, /import \{shuffle\} from '@\/lib\/shuffle';/);
    assert.match(showcase, /setItems\(shuffle\(products\)\.slice\(0, SHOWN\)\)/, 'el orden se decide en el navegador');
    assert.match(showcase, /role="tab"/);
    assert.match(showcase, /tabIndex=\{selected \? 0 : -1\}/);
    assert.match(showcase, /ArrowRight: \(index \+ 1\) % items\.length/);
});

test('ECOMM-229: la descripción del modelo llega como texto plano y corto', async () => {
    const {plainSummary} = await load(fragment('features/seller/workshops/showcase.tsx', 'export const plainSummary', '\n};'));
    assert.equal(plainSummary('<p>Cuero <b>legítimo</b>&nbsp;y suela &amp; plantilla.</p>'), 'Cuero legítimo y suela & plantilla.');
    const long = plainSummary(`<p>${'palabra '.repeat(60)}</p>`, 40);
    assert.ok(long.length <= 40 && long.endsWith('…'), long);
});

test('ECOMM-229: la bandeja del comprobante distingue PDF e imagen, avisa el progreso y no deshabilita al comprimir', async () => {
    const {proofKind} = await load(fragment('features/catalog/proof-tray-card.tsx', 'export function proofKind', '\n}'));
    assert.equal(proofKind('recibo.PDF'), 'PDF');
    assert.equal(proofKind('captura', 'image/png'), 'IMG');
    assert.equal(proofKind('notas.txt', 'text/plain'), 'ARCH');
    const card = read('features/catalog/proof-tray-card.tsx');
    assert.match(card, /role="progressbar"/);
    const upload = read('features/catalog/proof-upload.tsx');
    assert.match(upload, /aria-busy=\{compressing \|\| undefined\}/);
    assert.doesNotMatch(upload, /disabled=\{compressing/);
    assert.match(upload, /const plan = proofFilePlan\(files\);/, 'las reglas de tipo y tamaño no cambian');
    assert.match(upload, /grid-cols-\[minmax\(0,1fr\)\]/, 'un nombre largo no ensancha la bandeja');
});

test('ECOMM-229: carrito vacío, campana sin avisos y aviso sin conexión', () => {
    const drawer = read('features/catalog/cart-drawer.tsx');
    assert.match(drawer, /<EmptyBag/);
    assert.match(read('features/account/buyer-notices-pile.tsx'), /emptyArt=\{<BellQuiet/);
    assert.match(read('site/locale-layout.tsx'), /<OfflineNotice\/>/);
    const notice = read('features/shopping/offline-notice.tsx');
    assert.match(notice, /addEventListener\('offline', offline\)/);
    assert.match(notice, /addEventListener\('online', online\)/);
    const plug = read('components/ui/unplugged.tsx');
    assert.match(plug, /aria-busy=\{status === 'connecting' \|\| undefined\}/);
    for (const file of ['components/ui/unplugged.tsx', 'components/ui/empty-bag.tsx', 'components/ui/bell-quiet.tsx', 'components/ui/product-hover-showcase.tsx']) {
        assert.doesNotMatch(read(file), /repeat: Infinity/, `${file}: sin bucles`);
    }
});

test('ECOMM-229: los textos nuevos existen en español, inglés y alemán', () => {
    for (const locale of ['es', 'en', 'de']) {
        const seller = json(`features/seller/messages/${locale}.json`).Workshops;
        for (const key of ['showcaseRegion', 'showcaseTabs', 'showcaseView', 'showcaseModel', 'showcaseFrom']) assert.ok(seller[key], `${locale} Workshops.${key}`);
        assert.match(seller.showcaseModel, /\{n\}.*\{total\}/);
        assert.ok(json(`features/shopping/messages/${locale}.json`).OfflineNotice.title, `${locale} OfflineNotice`);
    }
});
