const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { strikeNoticeDecision } = require('../src/plugins/reputation/dashboard/strike-notice-model');
const { ReputationService } = require('../src/plugins/reputation/services/reputation.service');
const { AdminReputationResolver } = require('../src/plugins/reputation/api/reputation.resolver');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const strike = id => ({ id: String(id), createdAt: '2026-12-04T10:00:00Z', categoryLabel: 'No pagó', reason: 'Reservó y no pagó', orderCode: 'ABC', workshopName: 'Wonderland', customerName: 'Ana' });

test('revisión 2026-12-04: el GAD Cevallos ve los strikes nuevos a clientes; al entrar, también los casos abiertos', () => {
    // Con el dashboard abierto: solo lo posterior a lo ya avisado.
    let decision = strikeNoticeDecision({ latestId: '8', openCases: 2, strikes: [strike(8), strike(6)] }, '6', false);
    assert.deepEqual([decision.open, decision.fresh.map(item => item.id), decision.seen], [true, ['8'], '8']);
    decision = strikeNoticeDecision({ latestId: '8', openCases: 2, strikes: [] }, '8', false);
    assert.deepEqual([decision.open, decision.seen], [false, '8'], 'los casos abiertos no reabren el modal a cada consulta');
    // Al entrar (una vez por inicio de sesión), los casos abiertos sí abren el modal.
    assert.equal(strikeNoticeDecision({ latestId: '8', openCases: 2, strikes: [] }, '8', true).open, true);
    assert.equal(strikeNoticeDecision({ latestId: null, openCases: 0, strikes: [] }, null, true).open, false);
    assert.equal(strikeNoticeDecision({ latestId: '3', openCases: 0, strikes: [] }, null, false).seen, '3', 'recuerda hasta dónde avisó');
});

test('revisión 2026-12-04: reputationNotices es solo del superadministrador y lee strikes vigentes a clientes', async () => {
    assert.deepEqual(Reflect.getMetadata('__permissions__', AdminReputationResolver.prototype.reputationNotices), ['SuperAdmin']);
    const queries = [];
    const service = Object.create(ReputationService.prototype);
    service.connection = { getRepository: () => ({ query: async (sql, params) => { queries.push([sql, params]); return sql.includes('max(id)') ? [{ id: 12 }] : []; } }) };
    const superadmin = { userHasAllPermissions: () => true };
    assert.deepEqual(await service.customerStrikeNotices(superadmin, '9'), { latestId: '12', strikes: [] });
    assert.match(queries[0][0], /s\.target = 'CUSTOMER' AND s\.status = 'ACTIVE' AND s\.id > \$1/);
    assert.deepEqual(queries[0][1], [9]);
    await service.customerStrikeNotices(superadmin, null);
    assert.match(queries[2][0], /s\."createdAt" > now\(\) - interval '7 days'/, 'sin afterId, los últimos 7 días');
    await service.customerStrikeNotices(superadmin, '1 OR 1=1');
    assert.match(queries[4][0], /interval '7 days'/, 'un afterId que no es un número se ignora');
    await assert.rejects(service.customerStrikeNotices({ userHasAllPermissions: () => false }, null));
});

test('revisión 2026-12-04: el aviso vive en el layout del dashboard y solo consulta con permiso de superadministrador', () => {
    assert.match(read('src/plugins/reputation/dashboard/index.tsx'), /customProviders: \[\s*\{ id: 'reputation-strike-notice', location: 'layout', component: StrikeNoticeProvider \},/);
    const notice = read('src/plugins/reputation/dashboard/strike-notice.tsx');
    assert.match(notice, /const superadmin = isAuthenticated && hasPermissions\(\['SuperAdmin'\]\);/);
    assert.match(notice, /if \(!superadmin \|\| !userId\) return;/);
    assert.match(notice, /<Link to="\/reputation"/);
});
