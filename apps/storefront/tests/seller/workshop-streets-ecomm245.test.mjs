import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const load = async path => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(read(path), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);
const {plainAddress, workshopStreets} = await load('features/seller/workshops/workshop-streets.ts');
const map = await load('features/seller/workshops/cevallos-map.ts');

test('ECOMM-245: las direcciones se comparan sin tildes, mayúsculas ni signos', () => {
    assert.equal(plainAddress('Av. 13 de MAYO, S/N'), 'av 13 de mayo s n');
    assert.equal(plainAddress('  Pedro Fermín Cevallos y González Suárez '), 'pedro fermin cevallos y gonzalez suarez');
});

test('ECOMM-245: cada calle cuenta sus talleres por su nombre completo', () => {
    const streets = [{name: '13 de Mayo', aliases: []}, {name: '3 de Mayo', aliases: []}, {name: '24 de Mayo', aliases: []},
        {name: 'Gonzales Suárez', aliases: ['González Suárez']}];
    const found = workshopStreets([
        'Av. 13 de Mayo y González Suárez',
        'Calle 13 de mayo, Cevallos',
        '24 de Mayo, Ambato',
        '24 de Mayo y Bolívar, Cevallos',
        '',
    ], streets).map(({street, workshops}) => `${street.name} ${workshops}`);
    assert.deepEqual(found, ['13 de Mayo 2', '24 de Mayo 1', 'Gonzales Suárez 1'], '«13 de mayo» no cuenta para «3 de Mayo»; otra ciudad no cuenta salvo que diga Cevallos');
    assert.deepEqual(workshopStreets([], streets), []);
});

test('ECOMM-245: el plano tiene sus calles con trazo y rótulo dentro del dibujo', () => {
    assert.ok(map.MAP_STREETS.length >= 8);
    for (const street of map.MAP_STREETS) {
        assert.match(street.path, /^M\d/, street.name);
        assert.ok(street.label.x > map.MAP_VIEW.x && street.label.x < map.MAP_VIEW.x + map.MAP_VIEW.width, `${street.name} x`);
        assert.ok(street.label.y > map.MAP_VIEW.y && street.label.y < map.MAP_VIEW.y + map.MAP_VIEW.height, `${street.name} y`);
    }
    assert.match(read('features/seller/workshops/cevallos-map.ts'), /OpenStreetMap, licencia ODbL/);
    const hero = read('features/seller/workshops/workshops-hero.tsx');
    assert.match(hero, /workshopStreets\(addresses, MAP_STREETS\)\.slice\(0, MAX_STREETS\)/);
    assert.match(hero, /<span className="sr-only"> \(\{t\('opensInNewTab'\)\}\)<\/span>/, 'el enlace de la atribución avisa que abre otra pestaña');
});
