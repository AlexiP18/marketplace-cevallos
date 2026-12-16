const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
const { filterNotifications, groupNotifications, relativeTime } = require('../src/plugins/shipping/dashboard/notification-groups');
const { storageState } = require('../src/plugins/media/dashboard/storage-state');
const { WAREHOUSE_CAPABILITIES, WAREHOUSE_STAFF_PERMISSIONS, roleCan } = require('../src/plugins/multivendor/warehouse-role-matrix');
const { DEFAULT_SELLER_PERMISSIONS } = require('../src/plugins/multivendor/constants');
const { rolePermissions } = require('../src/plugins/multivendor/services/warehouse-user.service');

const notice = (id, kind, extra = {}) => ({ id, kind, title: `Aviso ${id}`, body: '', createdAt: `2026-12-15T10:0${id}:00Z`, communityShipmentId: null, orderId: null, readAt: null, ...extra });

test('ECOMM-230: el panel agrupa por tipo, filtra sin leer y busca por palabras', () => {
    const items = [
        notice('1', 'NEW_ORDER', { title: 'Compra nueva del pedido ABC123' }),
        notice('2', 'PAYMENT_PROOF', { body: 'Transferencia de Banco Pichincha', readAt: '2026-12-15T11:00:00Z' }),
        notice('3', 'COMMUNITY_MESSAGE'),
        notice('4', 'NEW_ORDER'),
        notice('5', 'FUTURE_KIND'),
    ];
    const groups = groupNotifications(items);
    assert.deepEqual(groups.map(group => group.title), ['Compras nuevas', 'Comprobantes', 'Envíos comunitarios', 'Otros avisos']);
    assert.deepEqual(groups[0].items.map(item => item.id), ['4', '1'], 'lo más reciente primero');
    assert.deepEqual(filterNotifications(items, '', true).map(item => item.id), ['1', '3', '4', '5']);
    assert.deepEqual(filterNotifications(items, 'abc123', false).map(item => item.id), ['1']);
    assert.deepEqual(filterNotifications(items, 'comprobante pichincha', false).map(item => item.id), ['2'], 'todas las palabras, también las del tipo');
    assert.deepEqual(filterNotifications(items, 'comprobante pichincha', true), [], 'leído y con «Sin leer» no aparece');
    const now = Date.parse('2026-12-15T12:00:00Z');
    assert.equal(relativeTime('2026-12-15T11:59:30Z', now), 'hace un momento');
    assert.equal(relativeTime('2026-12-15T11:55:00Z', now), 'hace 5 minutos');
    assert.equal(relativeTime('2026-12-14T11:00:00Z', now), 'ayer');
});

test('ECOMM-230: la campana del encabezado reemplaza la de Vendure y conserva las alertas', () => {
    const index = read('shipping/dashboard/index.tsx');
    assert.match(index, /toolbarItems: \[\{ id: 'notification-center', component: NotificationCenter, position: \{ itemId: 'alerts', order: 'replace' \} \}\]/);
    assert.doesNotMatch(index, /unreadNotificationsAlert/, 'los avisos ya no se repiten como alerta');
    const center = read('shipping/dashboard/notification-center.tsx');
    assert.match(center, /const \{ alerts \} = useAlerts\(\);/);
    assert.match(center, /event\.altKey \|\| !event\.shiftKey/, 'atajo con modificadores: no choca con escribir');
    assert.match(center, /aria-keyshortcuts="Alt\+Shift\+N"/);
    assert.match(center, /<BellQuiet label=/);
    assert.match(center, /mask-image:linear-gradient/, 'la lista que se desplaza muestra su borde');
    assert.match(read('shipping/dashboard/notifications-page.tsx'), /<BellQuiet label=/);
});

test('ECOMM-230: el medidor de imágenes sigue el cupo real y la regla de subida del servidor', () => {
    const gb = 1024 ** 3;
    assert.deepEqual(storageState({ storageUsedBytes: 1 * gb, storageQuotaBytes: 5 * gb, connected: false }), { ratio: 0.2, percent: 20, level: 'ok', uploadsPaused: false });
    assert.equal(storageState({ storageUsedBytes: 4 * gb, storageQuotaBytes: 5 * gb, connected: false }).level, 'low');
    assert.deepEqual(storageState({ storageUsedBytes: 6 * gb, storageQuotaBytes: 5 * gb, connected: false }), { ratio: 1, percent: 100, level: 'full', uploadsPaused: true });
    assert.equal(storageState({ storageUsedBytes: 6 * gb, storageQuotaBytes: 5 * gb, connected: true }).uploadsPaused, false, 'con Cloudinary la subida sigue');
    const service = fs.readFileSync(path.join(__dirname, '../src/plugins/media/workshop-storage.service.ts'), 'utf8');
    assert.match(service, /count\(\{ where: \{ channelId \} \}\)\) return;\s+if \(\(await this\.usedBytes\(ctx, channelId\)\) < this\.quotaBytes\) return;/, 'misma regla en el servidor');
    const page = read('media/dashboard/image-storage.tsx');
    assert.match(page, /lg:grid-cols-\[minmax\(0,1fr\)_minmax\(0,24rem\)\]/);
    assert.ok(page.indexOf('<StorageMeter') > page.indexOf('Mi cuenta de Cloudinary'), 'el medidor va en la columna derecha');
    assert.match(read('media/dashboard/storage-meter.tsx'), /role="meter"/);
});

test('ECOMM-230: la matriz de perfiles sale de los permisos que aplica el servidor', () => {
    assert.deepEqual(rolePermissions.BODEGUERO, [...WAREHOUSE_STAFF_PERMISSIONS.BODEGUERO]);
    assert.deepEqual(rolePermissions.DESPACHADOR, [...WAREHOUSE_STAFF_PERMISSIONS.DESPACHADOR]);
    for (const capability of WAREHOUSE_CAPABILITIES) assert.ok(DEFAULT_SELLER_PERMISSIONS.includes(capability.permission), `el dueño tiene ${capability.permission}`);
    const can = role => WAREHOUSE_CAPABILITIES.filter(item => roleCan(role, item)).map(item => item.id);
    assert.deepEqual(can('ADMINISTRADOR'), WAREHOUSE_CAPABILITIES.map(item => item.id));
    assert.deepEqual(can('BODEGUERO'), ['consult', 'catalog-read', 'stock']);
    assert.deepEqual(can('DESPACHADOR'), ['consult', 'dispatch']);
    // Las guardas de los resolvers del almacén usan esos mismos permisos.
    const warehouse = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/api/warehouse.resolver.ts'), 'utf8');
    assert.match(warehouse, /const ANY_STAFF = Permission\.ReadOrder;/);
    assert.match(warehouse, /const ADMIN_OR_STOCK = Permission\.ReadProduct;/);
    assert.match(warehouse, /const ADMIN_ONLY = Permission\.UpdateSeller;/);
    const users = read('multivendor/dashboard/warehouse-users.tsx');
    assert.match(users, /<RoleMatrix counts=\{counts\} \/>/);
    assert.doesNotMatch(users, /role="checkbox"|onToggle/, 'solo lectura');
});

test('ECOMM-230: aviso sin conexión en el dashboard, sin dependencias nuevas ni bucles', () => {
    const index = read('multivendor/dashboard/index.tsx');
    assert.match(index, /\{ id: 'dashboard-offline-notice', location: 'layout', component: DashboardOfflineNotice \}/);
    const notice = read('shared/dashboard/offline-notice.tsx');
    assert.match(notice, /export function DashboardOfflineNotice\(\{ children \}/);
    assert.match(notice, /return <>\{children\}<div role="status"/, 'como proveedor de layout, muestra el dashboard');
    assert.match(notice, /addEventListener\('offline', offline\)/);
    assert.match(notice, /aria-busy=\{status === 'connecting' \|\| undefined\}/);
    for (const file of ['shared/dashboard/offline-notice.tsx', 'shared/dashboard/bell-quiet.tsx', 'shipping/dashboard/notification-center.tsx', 'media/dashboard/storage-meter.tsx', 'multivendor/dashboard/warehouse-users.tsx']) {
        assert.doesNotMatch(read(file), /from 'motion|framer-motion/, `${file}: sin motion`);
    }
    const css = read('shared/dashboard/illustrations.css');
    assert.doesNotMatch(css, /infinite/);
    for (const [, ms] of css.matchAll(/(\d+)ms/g)) assert.ok(Number(ms) <= 800, `${ms} ms`);
    assert.match(css, /prefers-reduced-motion: reduce/);
});
