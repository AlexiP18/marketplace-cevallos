const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { validateStatusReason, STATUS_REASON_LIMITS } = require('../src/plugins/multivendor/status-reason');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor', file), 'utf8');

/** Query builder simulado que registra el orden pedido. */
function fakeQuery(orderBys = {}) {
    const calls = [];
    const query = {
        expressionMap: { orderBys },
        andWhere: () => query,
        addSelect: (selection, alias) => { calls.push(['select', selection, alias]); return query; },
        orderBy: (sort, order) => { calls.push(['orderBy', sort, order]); return query; },
        addOrderBy: (sort, order) => { calls.push(['addOrderBy', sort, order]); return query; },
        getManyAndCount: async () => [[], 0],
    };
    return { query, calls };
}

function listService(query) {
    const service = Object.create(SellerProfileService.prototype);
    service.listQueryBuilder = { build: () => query };
    return service;
}

test('ECOMM-137: las solicitudes pendientes van primero y después las más recientes', async () => {
    const { query, calls } = fakeQuery();
    await listService(query).findAll({ userHasAllPermissions: () => true });
    assert.deepEqual(calls, [
        ['select', "CASE WHEN sellerprofile.status = 'PENDING_APPROVAL' THEN 0 ELSE 1 END", 'pending_first'],
        ['orderBy', 'pending_first', 'ASC'],
        ['addOrderBy', 'sellerprofile.createdAt', 'DESC'],
    ]);
});

test('ECOMM-137: con un orden elegido en la tabla, las pendientes siguen primero', async () => {
    const { query, calls } = fakeQuery({ 'sellerprofile.businessName': 'ASC' });
    await listService(query).findAll({ userHasAllPermissions: () => true });
    assert.deepEqual(calls.slice(1), [['orderBy', 'pending_first', 'ASC'], ['addOrderBy', 'sellerprofile.businessName', 'ASC']]);
});

test('ECOMM-137: el motivo del rechazo o de la suspensión es obligatorio', async () => {
    assert.match(validateStatusReason('').error, /al menos 10/);
    assert.match(validateStatusReason('   corto  ').error, /al menos/);
    assert.match(validateStatusReason('x'.repeat(STATUS_REASON_LIMITS.max + 1)).error, /hasta 1000/);
    assert.deepEqual(validateStatusReason('  El RUC no   es de Cevallos.\r\n\r\n\r\nRevísalo. '), { value: 'El RUC no es de Cevallos.\n\nRevísalo.' });
    const service = Object.create(SellerProfileService.prototype);
    service.findOne = async () => ({ id: 1, status: 'PENDING_APPROVAL' });
    await assert.rejects(service.reject({}, 1, ''), /Escribe el motivo/);
    await assert.rejects(service.suspend({}, 1, null), /Escribe el motivo/);
});

test('ECOMM-137: rechazar y suspender usan un modal, y las redes sociales tienen su bloque recortado', () => {
    const detail = read('dashboard/seller-profile-detail.tsx');
    assert.doesNotMatch(detail, /window\.prompt|window\.alert/);
    assert.match(detail, /<SellerStatusDialog action=\{statusAction\}/);
    assert.match(detail, /onClick=\{\(\) => openStatus\('reject'\)\}/);
    assert.match(detail, /<SocialLinksList links=\{profile\.socialLinks\} \/>/);
    assert.match(detail, /grid-cols-\[7rem_minmax\(0,1fr\)\]/);
    assert.match(detail, /<span className="truncate">\{item\.value\}<\/span>/);
    const dialog = read('dashboard/seller-status-dialog.tsx');
    assert.match(dialog, /validateStatusReason\(reason\)/);
    assert.match(dialog, /if \(!open && !busy\) onClose\(\)/);
});
