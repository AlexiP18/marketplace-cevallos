const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');
const { DEFAULT_SELLER_PERMISSIONS } = require('../src/plugins/multivendor/constants');

const dv10 = base => { let sum = 0; [2, 1, 2, 1, 2, 1, 2, 1, 2].forEach((c, i) => { let m = Number(base[i]) * c; if (m >= 10) m -= 9; sum += m; }); return base + (10 - sum % 10) % 10; };
const CEDULA = dv10('171003406');
const RUC = CEDULA + '001';
const rejects = (fn, pattern) => assert.throws(fn, error => pattern.test(error.message));

function setup({ options = {}, takenEmail = false, takenSlug = false, takenChannel = false } = {}) {
    const calls = { roles: [], admins: [], events: [], saved: [], personal: [] };
    const repos = {
        User: { findOne: async () => takenEmail ? { id: 1 } : null },
        Administrator: { findOne: async () => null },
        // ECOMM-184: el slug se busca entre los actuales y los anteriores de todos los talleres.
        SellerProfile: { findOne: async () => null, find: async () => takenSlug ? [{ id: 1, slug: 'taller-uno', previousSlugs: [], channel: { id: 7 } }] : [], save: async value => { calls.saved.push(value); return value; } },
        Channel: { findOne: async () => takenChannel ? { id: 1 } : null },
        // ECOMM-95: el registro exige una institución activa del catálogo.
        FinancialInstitution: { find: async () => [{ id: 1, name: 'Banco' }, { id: 2, name: 'B' }] },
    };
    const getRepo = (_ctx, type) => repos[type.name];
    const connection = { rawConnection: { getRepository: type => repos[type.name] }, getRepository: getRepo };
    const channelService = {
        getDefaultChannel: async () => ({ id: 1, defaultLanguageCode: 'es', defaultCurrencyCode: 'USD', pricesIncludeTax: true, defaultTaxZone: { id: 3 }, defaultShippingZone: { id: 4 } }),
        create: async (_ctx, input) => ({ id: 9, code: input.code, token: input.token }),
    };
    const service = new SellerRegistrationService(
        connection, channelService,
        { create: async (_ctx, input) => ({ id: 5, name: input.name }) },
        { create: async (_ctx, input) => { calls.roles.push(input); return { id: 7 }; } },
        { create: async (_ctx, input) => { calls.admins.push(input); return { id: 11, ...input }; } },
        { findOne: async () => undefined },
        { save: async (...args) => { calls.personal.push(args); } },
        { create: async () => ({ apiType: 'admin' }) },
        { authOptions: { superadminCredentials: { identifier: 'superadmin' } } },
        { publish: async event => { calls.events.push(event); } },
        // ECOMM-134: consentimientos aceptados; su validación tiene pruebas propias (seller-consent.test.cjs).
        { verify: consents => { calls.consents = consents; return []; }, record: async () => [], document: () => null },
        options,
    );
    return { service, calls };
}

function input(overrides = {}) {
    return {
        business: { name: ' Taller Uno ', slug: 'taller-uno', address: 'Calle 1', contactPhone: '0962646958', socialLinks: { facebook: 'https://facebook.com/uno', whatsapp: '0962646958' } },
        tax: { ruc: RUC, contactPhone: '0962646958', regimenSri: 'GENERAL', obligadoContabilidad: false },
        administrator: { firstName: 'Ana', lastName: 'Lopez', emailAddress: 'Ana@Taller.com', password: 'clave-segura', confirmPassword: 'clave-segura', contactPhone: '0962646958' },
        paymentModalities: { transferenciaBancaria: true },
        primaryBankAccount: { bankName: 'Banco', accountType: 'AHORROS', accountNumber: '123', accountHolderId: CEDULA },
        ...overrides,
    };
}
const apiCtx = { apiType: 'shop' };

test('valida cédula y RUC ecuatorianos con el dígito verificador oficial', () => {
    const { service } = setup();
    assert.doesNotThrow(() => service.validateEcuadorianIdentityDocument(CEDULA));
    assert.doesNotThrow(() => service.validateEcuadorianRuc(RUC));
    rejects(() => service.validateEcuadorianIdentityDocument(CEDULA.slice(0, 9) + (Number(CEDULA[9]) + 1) % 10), /no es válida/);
    rejects(() => service.validateEcuadorianIdentityDocument('9910034065'), /ecuatoriano válido/);
    rejects(() => service.validateEcuadorianIdentityDocument('123'), /10 o 13 dígitos/);
    rejects(() => service.validateEcuadorianRuc(CEDULA + '000'), /no puede ser 000/);
    rejects(() => service.validateEcuadorianRuc('17100340650'), /13 dígitos/);
    rejects(() => service.validateEcuadorianRuc('9910034065001'), /provincia/);
    rejects(() => service.validateEcuadorianRuc('1770034065001'), /tercer dígito/);
});

test('rechaza enlaces sociales que no son http o https y completa los que no tienen https (ECOMM-95)', () => {
    const { service } = setup();
    assert.doesNotThrow(() => service.normalizeSocialLinks({ facebook: 'https://facebook.com/x', whatsapp: 'no se valida aquí' }));
    rejects(() => service.normalizeSocialLinks({ instagram: 'javascript:alert(1)' }), /Instagram/);
    rejects(() => service.normalizeSocialLinks({ website: 'javascript:alert(1)' }), /sitio web/);
    const links = { tiktok: 'tiktok.com/@x' };
    service.normalizeSocialLinks(links);
    assert.equal(links.tiktok, 'https://tiktok.com/@x');
});

test('no crea nada si falla la validación de contraseña, correo, slug o duplicados', async () => {
    const cases = [
        [{}, input({ administrator: { ...input().administrator, password: 'corta', confirmPassword: 'corta' } }), /al menos 8/],
        [{}, input({ administrator: { ...input().administrator, confirmPassword: 'otra-clave' } }), /no coinciden/],
        [{}, input({ administrator: { ...input().administrator, emailAddress: 'sin-arroba' } }), /correo electrónico no es válido/],
        // Auditoría S8: en la tienda pública el mensaje no confirma que el correo exista.
        [{ takenEmail: true }, input(), /No pudimos registrar el taller con ese correo/],
        [{}, input({ business: { ...input().business, slug: 'Con Espacios' } }), /slug del negocio/],
        [{ takenSlug: true }, input(), /ya está en uso/],
        [{ takenChannel: true }, input(), /ya existe en el sistema/],
        [{}, input({ business: { ...input().business, contactPhone: '123' } }), /celular/i],
        [{}, input({ primaryBankAccount: { bankName: '', accountType: 'AHORROS', accountNumber: '1' } }), /cuenta bancaria principal/],
        [{}, input({ secondaryBankAccount: { bankName: 'B', accountType: 'AHORROS', accountNumber: '' } }), /secundaria/],
    ];
    for (const [flags, data, pattern] of cases) {
        const { service, calls } = setup(flags);
        await assert.rejects(() => service.registerSeller(apiCtx, data), error => pattern.test(error.message), String(pattern));
        assert.deepEqual([calls.roles, calls.admins, calls.saved, calls.events], [[], [], [], []], 'una validación fallida no debe crear entidades');
    }
});

test('la foto de perfil solo se acepta desde la API de administración', async () => {
    const { service } = setup();
    const data = input(); data.administrator.photoAssetId = '3';
    await assert.rejects(() => service.registerSeller(apiCtx, data), /foto de perfil se puede establecer desde el administrador/);
});

test('registra un vendedor pendiente de aprobación con rol propio del canal', async () => {
    const { service, calls } = setup();
    const result = await service.registerSeller(apiCtx, input());
    assert.equal(result.success, true);
    assert.equal(result.profile.status, 'PENDING_APPROVAL');
    assert.match(result.message, /pendiente de aprobación/);
    assert.equal(result.profile.slug, 'taller-uno');
    assert.equal(result.profile.businessName, 'Taller Uno');
    assert.deepEqual(calls.roles[0], { code: 'seller-admin-taller-uno', description: 'Rol de Vendedor/Almacenista - Taller Uno', permissions: DEFAULT_SELLER_PERMISSIONS, channelIds: [9] });
    assert.deepEqual(calls.admins[0].roleIds, [7]);
    assert.equal(calls.events.length, 1);
    assert.equal(calls.events[0].constructor.name, 'SellerRegisteredEvent');
    assert.equal(calls.personal.length, 1);
});

test('activa de inmediato con autoApproveSellers o activateImmediately y normaliza teléfonos', async () => {
    for (const [options, immediately] of [[{ autoApproveSellers: true }, false], [{}, true]]) {
        const { service } = setup({ options });
        const result = await service.registerSeller(apiCtx, input(), immediately);
        assert.equal(result.profile.status, 'ACTIVE');
        assert.match(result.message, /activado exitosamente/);
        assert.equal(result.profile.contactPhone, '096 264 6958');
    }
});

test('usa los permisos configurados del vendedor en lugar de los predeterminados', async () => {
    const { service, calls } = setup({ options: { sellerPermissions: ['ReadProduct'] } });
    await service.registerSeller(apiCtx, input());
    assert.deepEqual(calls.roles[0].permissions, ['ReadProduct']);
});
