import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('ECOMM-139: la página del taller muestra el horario por líneas', () => {
    const page = readFileSync(new URL('../../src/features/seller/workshops/routes/detail-page.tsx', import.meta.url), 'utf8');
    assert.match(page, /data-workshop-schedule>\{schedule\.split\('\\n'\)\.filter\(Boolean\)\.map\(line => <li key=\{line\}>\{line\}<\/li>\)\}<\/ul>/);
});
