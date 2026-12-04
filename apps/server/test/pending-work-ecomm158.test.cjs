const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true, compilerOptions: { jsx: 'react-jsx' } });
const { workItems } = require('../src/plugins/warehouse/dashboard/pending-work');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-158: el modal de entrada lista revisar, alistar y despachar, en ese orden y solo lo pendiente', () => {
    assert.deepEqual(workItems(null), []);
    assert.deepEqual(workItems({ toReview: 0, toPick: 0, toDispatch: 0 }), []);
    const items = workItems({ toReview: 2, toPick: 1, toDispatch: 3 });
    assert.deepEqual(items.map(item => [item.id, item.count, item.to]), [['review', 2, '/warehouse/dispatch'], ['pick', 1, '/warehouse/picking'], ['dispatch', 3, '/warehouse/dispatch']]);
    assert.deepEqual(items.map(item => item.title), ['2 comprobantes de pago por revisar', '1 pedido pagado por alistar', '3 pedidos alistados por despachar']);
    assert.deepEqual(items[2].search, { vista: 'despacho' });
    // Un pago con PayPal: sin comprobante ni aviso activo, pero con el pedido por alistar.
    assert.deepEqual(workItems({ toReview: 0, toPick: 1, toDispatch: 0 }).map(item => item.id), ['pick']);
});

test('ECOMM-158: el aviso de entrada cuenta el trabajo desde los pedidos, no desde los avisos sin leer', () => {
    const notice = read('src/plugins/warehouse/dashboard/pending-review-notice.tsx');
    assert.match(notice, /initial \? \(api\.query\(pendingWorkQuery\)/, 'al entrar se consulta el trabajo pendiente');
    assert.match(notice, /workItems\(pendingWork\)\.length > 0/, 'el trabajo pendiente abre el modal de entrada');
    assert.match(notice, /readSeen\(entry\) !== loginStamp/, 'una vez por inicio de sesión (ECOMM-163)');
    const service = read('src/plugins/warehouse/services/warehouse.service.ts');
    assert.match(service, /async pendingWork\(ctx: RequestContext\)/);
    assert.match(service, /o\.state = 'PaymentSettled'[^\n]*\(op\.details -> 'delivery'\) IS NULL/, 'mismo criterio que «Por despachar» (dispatchTab)');
    assert.match(service, /this\.actor\(ctx, \['ADMINISTRADOR', 'DESPACHADOR'\]\)\.then\(\(\) => this\.pendingProofs\(ctx\)\.getCount\(\), \(\) => 0\)/, 'el bodeguero no ve comprobantes');
    assert.match(read('src/plugins/warehouse/dashboard/dispatch-page.tsx'), /if \(wantedView === 'despacho'\) setView\('dispatch'\)/);
});
