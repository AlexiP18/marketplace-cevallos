const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const vocab = require('../src/plugins/footwear-catalog/catalog-vocabulary');
const { WorkshopVocabularyService } = require('../src/plugins/footwear-catalog/services/workshop-vocabulary.service');
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');

/** Tabla en memoria de valores por canal; `used` simula productos del taller que usan un valor. */
function setup(rows = [], used = 0) {
    let nextId = 100;
    const repo = {
        find: async ({ where }) => rows.filter(row => (where.channelId === undefined || row.channelId === where.channelId) && (!where.kind || row.kind === where.kind)),
        save: async row => { if (!row.id) { row.id = nextId++; rows.push(row); } return row; },
        remove: async row => { rows.splice(rows.indexOf(row), 1); },
        query: async (sql, params) => { repo.lastQuery = { sql, params }; return [{ count: used }]; },
    };
    const service = new WorkshopVocabularyService({ getRepository: () => repo });
    const ctx = channelId => ({ channelId, channel: { code: channelId === 1 ? '__default_channel__' : `taller-${channelId}` } });
    return { service, rows, repo, ctx };
}

test('ECOMM-186: vocabulario comun mas el propio; un rango comun ajustado reemplaza sus tallas', () => {
    const v = vocab.buildVocabulary([
        { id: '1', kind: 'SUELA', value: 'Poliuretano', label: 'Poliuretano' },
        { id: '2', kind: 'RANGO_TALLA', value: 'Grande_37_45', label: 'Grande', sizeFrom: 37, sizeTo: 46 },
        { id: '3', kind: 'RANGO_TALLA', value: 'Bebe', label: 'Bebé', sizeFrom: 16, sizeTo: 20 },
    ]);
    assert.deepEqual(v.suelas.map(s => s.value), ['PVC', 'TR', 'Caucho', 'EVA', 'Poliuretano']);
    assert.deepEqual(v.ranges.map(r => `${r.value}:${r.from}-${r.to}`), ['Bebe:16-20', 'Pequeno_21_26:21-26', 'Mediano_27_36:27-36', 'Grande_37_45:37-46']);
    assert.deepEqual(vocab.sizesFromRanges(['Grande_37_45'], v.ranges).at(-1), '46');
    assert.equal(vocab.rangeForSize('18', v.ranges), 'Bebe');
    assert.ok(vocab.isAllowedSize('46', ['Grande_37_45'], v.ranges));
    assert.ok(!vocab.isAllowedSize('46', ['Grande_37_45']), 'sin ajuste, el rango común termina en 45');
    assert.equal(vocab.vocabularyValueCode(' Cuero  graso é '), 'Cuero_graso_e');
    assert.match(vocab.sizeRangeError(30, 20), /desde/);
    assert.match(vocab.sizeRangeError(10, 20), /de 15 a 50/);
    assert.equal(vocab.sizeRangeError(21, 26), undefined);
});

test('ECOMM-186: el taller crea valores propios sin duplicar los comunes ni cruzar rangos', async () => {
    const { service, rows, ctx } = setup();
    const suela = await service.save(ctx(5), { kind: 'SUELA', label: '  Poli   uretano ' });
    assert.deepEqual([suela.channelId, suela.value, suela.label], [5, 'Poli_uretano', 'Poli uretano']);
    await assert.rejects(service.save(ctx(5), { kind: 'SUELA', label: 'pvc' }), /Ya existe la suela «pvc»/);
    await assert.rejects(service.save(ctx(5), { kind: 'ESTILO', label: '' }), /1 a 60/);
    await assert.rejects(service.save(ctx(5), { kind: 'RANGO_TALLA', label: 'Juvenil', sizeFrom: 30, sizeTo: 35 }), /Se cruza con Mediano \(27–36\)/);
    const bebe = await service.save(ctx(5), { kind: 'RANGO_TALLA', label: 'Bebé', sizeFrom: 16, sizeTo: 20 });
    assert.equal(bebe.value, 'Bebe');
    // Ajustar un rango común guarda su código y el desde/hasta del taller; no puede pisar a otro rango.
    await assert.rejects(service.save(ctx(5), { kind: 'RANGO_TALLA', value: 'Pequeno_21_26', label: 'x', sizeFrom: 19, sizeTo: 26 }), /Se cruza con Bebé \(16–20\)/);
    const ajuste = await service.save(ctx(5), { kind: 'RANGO_TALLA', value: 'Grande_37_45', label: 'otro', sizeFrom: 37, sizeTo: 46 });
    assert.deepEqual([ajuste.value, ajuste.label, ajuste.sizeTo], ['Grande_37_45', 'Grande', 46]);
    // Renombrar no cambia el código ya guardado en productos.
    const renombrada = await service.save(ctx(5), { id: suela.id, kind: 'SUELA', label: 'Poliuretano' });
    assert.deepEqual([renombrada.value, renombrada.label], ['Poli_uretano', 'Poliuretano']);
    await assert.rejects(service.save(ctx(6), { id: suela.id, kind: 'SUELA', label: 'Robada' }), /no existe en tu taller/);
    assert.equal(rows.length, 3);
});

test('ECOMM-186: los valores propios no se comparten; el superadministrador acepta los de todos', async () => {
    const { service, ctx } = setup([{ id: 1, channelId: 5, kind: 'SUELA', value: 'Poliuretano', label: 'Poliuretano' }]);
    assert.equal(await service.validate(ctx(5), 'SUELA', ['PVC', 'poliuretano']), undefined);
    assert.match(await service.validate(ctx(6), 'SUELA', ['PVC', 'Poliuretano']), /«Poliuretano» no es una suela de tu taller/);
    assert.equal(await service.validate(ctx(1), 'SUELA', ['Poliuretano']), undefined);
    assert.equal(await service.validate(ctx(6), 'ESTILO', null), undefined);
    assert.match(await service.validate(ctx(6), 'RANGO_TALLA', ['Bebe']), /no es un rango de talla/);
    // Los campos del producto validan con el vocabulario del taller en lugar de opciones fijas.
    for (const name of ['estilo', 'suela', 'capellada', 'rangoTallas']) {
        const field = footwearCustomFields.Product.find(item => item.name === name);
        assert.equal(field.options, undefined, name);
        assert.equal(typeof field.validate, 'function', name);
    }
});

test('ECOMM-186: un valor en uso no se elimina; un rango comun ajustado vuelve al original', async () => {
    const inUse = setup([{ id: 1, channelId: 5, kind: 'SUELA', value: 'Poliuretano', label: 'Poliuretano' }], 2);
    await assert.rejects(inUse.service.remove(inUse.ctx(5), 1), /2 productos la usan en sus datos o en sus variantes/);
    // ECOMM-187: también cuentan las variantes vigentes con esa suela.
    assert.deepEqual(inUse.repo.lastQuery.params, [5, '%"Poliuretano"%', 'Poliuretano', 'calzado-suela', 'calzado-suela-%']);
    const free = setup([{ id: 1, channelId: 5, kind: 'ESTILO', value: 'Mocasines', label: 'Mocasines' }, { id: 2, channelId: 5, kind: 'RANGO_TALLA', value: 'Grande_37_45', label: 'Grande', sizeFrom: 37, sizeTo: 46 }], 0);
    assert.equal(await free.service.remove(free.ctx(5), 1), true);
    assert.deepEqual(free.repo.lastQuery.params, [5, 'Mocasines']);
    const usedRange = setup([{ id: 2, channelId: 5, kind: 'RANGO_TALLA', value: 'Grande_37_45', label: 'Grande', sizeFrom: 37, sizeTo: 46 }], 9);
    assert.equal(await usedRange.service.remove(usedRange.ctx(5), 2), true, 'restablecer un rango común no depende del uso');
    await assert.rejects(free.service.remove(free.ctx(6), 2), /no existe en tu taller/);
});
