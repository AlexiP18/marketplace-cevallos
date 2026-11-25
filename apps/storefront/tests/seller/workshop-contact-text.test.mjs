import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-121: la cabecera del taller muestra en texto el teléfono y el correo, además de los botones', () => {
    const page = read('features/seller/workshops/routes/detail-page.tsx');
    assert.match(page, /const phoneText = \(storefront\?\.showPhone \?\? true\) \? workshop\.contactPhone\.trim\(\) : ''/);
    assert.match(page, /href=\{`mailto:\$\{email\}`\}/);
    assert.ok(page.indexOf('mailto:') < page.indexOf("aria-label={t('contactTitle')}"), 'el texto va antes de los botones');
    assert.match(read('features/seller/workshops/data.ts'), /contactPhone contactEmail logo/);
});
