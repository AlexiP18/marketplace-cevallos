const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { ECUADOR_PROVINCES, citiesOf } = require('../src/plugins/marketplace/ecuador-regions');

test('ECOMM-122: 24 provincias con código ISO 3166-2 y 221 cantones', () => {
    assert.equal(ECUADOR_PROVINCES.length, 24);
    assert.equal(new Set(ECUADOR_PROVINCES.map(province => province.code)).size, 24);
    for (const province of ECUADOR_PROVINCES) {
        assert.match(province.code, /^EC-[A-Z]{1,2}$/);
        assert.ok(province.cities.length > 0, province.name);
        assert.equal(new Set(province.cities).size, province.cities.length, `${province.name}: cantones repetidos`);
    }
    assert.equal(ECUADOR_PROVINCES.reduce((total, province) => total + province.cities.length, 0), 221);
    assert.ok(citiesOf('EC-T').includes('Cevallos'));
    assert.deepEqual(citiesOf('XX-1'), []);
});

test('ECOMM-122: la migración registra las mismas provincias en Vendure y deja solo Ecuador habilitado', () => {
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791778400000-ecuador-provinces.ts'), 'utf8');
    for (const province of ECUADOR_PROVINCES) assert.ok(migration.includes(`['${province.code}', '${province.name}']`), province.code);
    assert.match(migration, /VALUES \(\$1, 'province', true, \$2, 'Province'\)/);
    assert.match(migration, /UPDATE "region" SET "enabled" = \("code" = 'EC'\) WHERE "type" = 'country'/);
});

test('ECOMM-122: la Shop API publica las provincias habilitadas de Ecuador con sus cantones', () => {
    const resolver = fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/ecuador-regions.resolver.ts'), 'utf8');
    assert.match(resolver, /where: \{ enabled: true, parent: \{ code: 'EC' \} \}/);
    assert.match(resolver, /cities: citiesOf\(province\.code\)/);
    assert.match(fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/marketplace.plugin.ts'), 'utf8'), /extend type Query \{ ecuadorProvinces: \[EcuadorProvince!\]! \}/);
});
