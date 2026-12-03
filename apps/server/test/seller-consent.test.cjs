// ECOMM-134: consentimientos del registro de talleres y cuenta bancaria única.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const legal = require('../src/plugins/multivendor/legal/seller-legal-documents');
const { SellerConsentService } = require('../src/plugins/multivendor/services/seller-consent.service');
const { bankAccountKey } = require('../src/plugins/multivendor/bank-accounts');
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');

const accepted = (overrides = {}) => legal.SELLER_REGISTRATION_CONSENTS.map(code => ({
    code, version: legal.LEGAL_DOCUMENTS[code].version, hash: legal.legalDocumentHash(legal.LEGAL_DOCUMENTS[code]), accepted: true, acceptedAt: new Date().toISOString(), ...overrides[code],
}));

test('los tres documentos del registro, en orden, con casilla y huella estable', () => {
    assert.deepEqual(legal.SELLER_REGISTRATION_CONSENTS, ['SELLER_TERMS', 'SELLER_DATA_CONSENT', 'SELLER_DATA_AGREEMENT']);
    assert.equal(legal.SELLER_TERMS.acceptLabel, 'He leído y acepto los términos y condiciones.');
    assert.equal(legal.SELLER_DATA_CONSENT.acceptLabel, 'He leído y acepto el tratamiento de mis datos.');
    assert.equal(legal.SELLER_DATA_AGREEMENT.acceptLabel, 'Acepto el acuerdo de uso de datos.');
    assert.ok(legal.SELLER_DATA_AGREEMENT.pages.length >= 3, 'el acuerdo se muestra paginado');
    assert.match(JSON.stringify(legal.SELLER_TERMS), /cantón Cevallos/, 'los términos declaran el alcance a Cevallos');
    for (const document of Object.values(legal.LEGAL_DOCUMENTS)) assert.match(legal.legalDocumentHash(document), /^[0-9a-f]{64}$/);
    assert.equal(legal.legalDocumentHash(legal.SELLER_TERMS), legal.legalDocumentHash(structuredClone(legal.SELLER_TERMS)));
    assert.notEqual(legal.legalDocumentHash(legal.SELLER_TERMS), legal.legalDocumentHash({ ...legal.SELLER_TERMS, version: String(Number(legal.SELLER_TERMS.version) + 1) }), 'otra versión, otra huella');
    // El consentimiento incorpora la política: si la política cambia, cambia su huella.
    const before = legal.legalDocumentHash(legal.SELLER_DATA_CONSENT);
    const policy = legal.LEGAL_DOCUMENTS.PERSONAL_DATA_POLICY;
    legal.LEGAL_DOCUMENTS.PERSONAL_DATA_POLICY = { ...policy, version: '9' };
    try { assert.notEqual(legal.legalDocumentHash(legal.SELLER_DATA_CONSENT), before); } finally { legal.LEGAL_DOCUMENTS.PERSONAL_DATA_POLICY = policy; }
});

test('sin aceptar los tres documentos vigentes no se registra; la hora del navegador se acota', () => {
    const service = new SellerConsentService({});
    assert.equal(service.verify(accepted()).length, 3);
    assert.throws(() => service.verify(null), /debes aceptar/);
    assert.throws(() => service.verify(accepted().slice(0, 2)), /debes aceptar/);
    assert.throws(() => service.verify(accepted({ SELLER_DATA_AGREEMENT: { accepted: false } })), /debes aceptar/);
    assert.throws(() => service.verify(accepted({ SELLER_TERMS: { hash: '0'.repeat(64) } })), /se actualizaron/);
    assert.throws(() => service.verify(accepted({ SELLER_TERMS: { version: '0' } })), /se actualizaron/);
    const old = service.verify(accepted({ SELLER_TERMS: { acceptedAt: '2020-01-01T00:00:00Z' } }));
    assert.equal(old[0].clientAcceptedAt, null, 'una hora del navegador absurda no se guarda');
    assert.equal(service.document('NO_EXISTE'), null);
    assert.equal(service.document('PERSONAL_DATA_POLICY').hash, legal.legalDocumentHash(legal.PERSONAL_DATA_POLICY));
});

test('la evidencia guarda IP y navegador de la petición original y se puede verificar', async () => {
    const saved = [];
    const repo = { save: async rows => { saved.push(...rows); return rows; }, find: async () => saved.map((row, index) => ({ ...row, id: index + 1 })) };
    const service = new SellerConsentService({ getRepository: () => repo });
    const origin = { req: { ip: '190.152.10.5', headers: { 'user-agent': 'Mozilla/5.0 prueba' } } };
    const rows = await service.record({}, origin, 7, { email: 'ana@taller.test', ruc: '1790012345001' }, service.verify(accepted()));
    assert.equal(rows.length, 3);
    assert.deepEqual(rows.map(row => [row.sellerProfileId, row.ipAddress, row.userAgent]), Array(3).fill([7, '190.152.10.5', 'Mozilla/5.0 prueba']));
    for (const row of rows) assert.equal(row.evidenceHash, legal.consentEvidenceHash(row));
    let listed = await service.forProfile({}, 7);
    assert.ok(listed.every(row => row.verified), 'huellas íntegras');
    assert.equal(listed[0].documentTitle, 'Términos y condiciones');
    saved[0].ipAddress = '10.0.0.1';
    listed = await service.forProfile({}, 7);
    assert.equal(listed[0].verified, false, 'un dato alterado deja de coincidir');
});

test('cuenta bancaria única: institución y número normalizados; los talleres rechazados no cuentan', async () => {
    assert.equal(bankAccountKey({ bankName: ' Banco  Pichincha ', accountNumber: '0022-1234-56' }), bankAccountKey({ bankName: 'banco pichincha', accountNumber: '221234 56' }));
    assert.notEqual(bankAccountKey({ bankName: 'Banco Pichincha', accountNumber: '2212345' }), bankAccountKey({ bankName: 'Cooperativa Ambato', accountNumber: '2212345' }), 'el mismo número en otra institución es otra cuenta');
    const profiles = [
        { id: 1, status: 'ACTIVE', primaryBankAccount: { bankName: 'Banco Pichincha', accountNumber: '2200112233' }, secondaryBankAccount: { bankName: 'Produbanco', accountNumber: '555' } },
        { id: 2, status: 'REJECTED', primaryBankAccount: { bankName: 'Banco Guayaquil', accountNumber: '999' }, secondaryBankAccount: null },
    ];
    const service = Object.create(SellerRegistrationService.prototype);
    service.connection = { getRepository: () => ({ find: async () => profiles }) };
    await assert.rejects(service.assertBankAccountsAvailable({}, [{ bankName: 'banco pichincha', accountNumber: '02200112233' }]), /ya está registrada para otro taller/);
    await assert.rejects(service.assertBankAccountsAvailable({}, [{ bankName: 'Otro', accountNumber: '1' }, { bankName: 'Produbanco', accountNumber: '555' }]), /otro taller/, 'también la secundaria');
    await assert.doesNotReject(service.assertBankAccountsAvailable({}, [{ bankName: 'Banco Guayaquil', accountNumber: '999' }]), 'de un taller rechazado');
    await assert.doesNotReject(service.assertBankAccountsAvailable({}, [{ bankName: 'Banco Pichincha', accountNumber: '2200112233' }], 1), 'el propio taller al editar');
    await assert.rejects(service.assertBankAccountsAvailable({}, [{ bankName: 'X', accountNumber: '12' }, { bankName: 'x', accountNumber: '012' }]), /distinta de la principal/);
    assert.equal(service.isBankAccountAvailable, undefined, 'ECOMM-176 (B3): sin consulta pública de cuentas');
});

test('registro: consentimientos antes de crear nada; cuenta única al validar y al editar el perfil', () => {
    const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
    const registration = read('plugins/multivendor/services/seller-registration.service.ts');
    assert.ok(registration.indexOf('this.consents.verify(input.consents)') < registration.indexOf('this.sellerService.create('), 'se valida antes de crear el vendedor');
    assert.match(registration, /ctx\.apiType === 'admin' \? \[\] : this\.consents\.verify\(input\.consents\)/);
    assert.match(registration, /await this\.assertBankAccountsAvailable\(ctx, \[input\.primaryBankAccount, input\.secondaryBankAccount\]\);/);
    assert.match(read('plugins/multivendor/services/seller-profile.service.ts'), /await this\.registration\.assertBankAccountsAvailable\(ctx, \[primary, secondary\], profile\.id\);/);
    assert.match(read('plugins/multivendor/api/admin-seller-profile.resolver.ts'), /@Allow\(Permission\.SuperAdmin\)\s+@Query\(\)\s+sellerProfileConsents/);
    const migration = read('migrations/1791778800000-seller-consents.ts');
    assert.match(migration, /REFERENCES "seller_profile"\("id"\) ON DELETE SET NULL/, 'la evidencia sobrevive al perfil');
    assert.match(migration, /"acceptedAt" TIMESTAMP WITH TIME ZONE NOT NULL/);
});

test('ECOMM-183: los textos nombran al GAD sin «en adelante» y su versión subió', () => {
    for (const document of Object.values(legal.LEGAL_DOCUMENTS)) {
        assert.doesNotMatch(JSON.stringify(document.pages), /en adelante, «el GAD/, document.code);
        assert.equal(document.version, '2', document.code);
    }
    assert.match(JSON.stringify(legal.SELLER_DATA_AGREEMENT.pages[0][0]), /^\{"type":"paragraph","text":"El Gobierno Autónomo Descentralizado Municipal del Cantón Cevallos \(GAD Municipal de Cevallos\) pone/);
});
