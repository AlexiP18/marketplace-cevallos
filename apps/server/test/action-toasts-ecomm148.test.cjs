const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const Module = require('node:module');
const toasts = [];
// El dashboard no se carga en Node: se reemplaza `toast` de @vendure/dashboard por uno que registra las llamadas.
const originalLoad = Module._load;
Module._load = function (request, ...rest) {
    if (request === '@vendure/dashboard') return { toast: Object.assign((text, options) => toasts.push(['info', text, options]), { success: (text, options) => toasts.push(['success', text, options]), error: (text, options) => toasts.push(['error', text, options]) }) };
    return originalLoad.call(this, request, ...rest);
};
const { isErrorText, showActionToast, ACTION_TOAST_MS } = require('../src/plugins/shared/dashboard/action-toast');
const { markHandled, wasHandled } = require('../src/plugins/warehouse/dashboard/handled-orders');
const { DASHBOARD_BUNDLE_PATCHES } = require('../src/plugins/shared/dashboard/bundle-patches');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-148: los mensajes flotantes salen arriba a la derecha, se cierran solos y con botón para cerrarlos', () => {
    const patch = DASHBOARD_BUNDLE_PATCHES.find(item => item.id === 'toaster-top-right');
    const toaster = 'const Toaster = ({ ...props }) => {\n  const { theme = "system" } = z();\n  return /* @__PURE__ */ jsx(\n    Toaster$1,\n    {\n      theme,\n      position: "top-center",\n      className: "toaster group",';
    const patched = toaster.replace(patch.find, patch.replace);
    assert.match(patched, /position: "top-right", richColors: true, closeButton: true, duration: 5000/);
    assert.doesNotMatch(patched, /top-center/);
});

test('ECOMM-148: éxito o error según el resultado; los errores duran más', () => {
    toasts.length = 0;
    showActionToast('✓ Datos guardados.');
    showActionToast('No se pudo guardar la tabla.');
    showActionToast('Selecciona una talla, capellada y suela configuradas para este producto.');
    showActionToast('Variante agregada a la tabla. Guarda las variantes cuando termines.');
    showActionToast('Escribe el nombre del transportista.', 'auto');
    showActionToast('Pago aprobado', 'error');
    showActionToast('   ');
    assert.deepEqual(toasts.map(([kind, text, options]) => [kind, text, options.duration]), [
        ['success', 'Datos guardados.', ACTION_TOAST_MS.success],
        ['error', 'No se pudo guardar la tabla.', ACTION_TOAST_MS.error],
        ['error', 'Selecciona una talla, capellada y suela configuradas para este producto.', ACTION_TOAST_MS.error],
        ['success', 'Variante agregada a la tabla. Guarda las variantes cuando termines.', ACTION_TOAST_MS.success],
        ['error', 'Escribe el nombre del transportista.', ACTION_TOAST_MS.error],
        ['error', 'Pago aprobado', ACTION_TOAST_MS.error],
    ]);
    assert.equal(isErrorText('Ya existe una variante con esta combinación.'), true);
    assert.equal(isErrorText('Contactos guardados.'), false);
});

test('ECOMM-148: las páginas ya no pintan el resultado debajo del formulario', () => {
    const pages = ['multivendor/dashboard/my-warehouse.tsx', 'multivendor/dashboard/size-chart.tsx', 'multivendor/dashboard/warehouse-users.tsx', 'multivendor/dashboard/administrator-personal-profile.tsx',
        'security/dashboard/administrator-password.tsx', 'multivendor/dashboard/digital-wallets.tsx', 'media/dashboard/image-storage.tsx', 'labeling/dashboard/labeling-page.tsx', 'support/dashboard/support-page.tsx',
        'reviews/dashboard/reviews-page.tsx', 'shipping/dashboard/notifications-page.tsx', 'multivendor/dashboard/seller-profile-edit.tsx', 'multivendor/dashboard/financial-institutions.tsx',
        'multivendor/dashboard/seller-logo-picker.tsx', 'footwear-catalog/dashboard/components/editable-variant-matrix.tsx'];
    for (const page of pages) {
        const source = read(`src/plugins/${page}`);
        assert.match(source, /useActionToast\(/, page);
        assert.doesNotMatch(source, /\{(message|failure) && <p role="(status|alert)"/, page);
        const implicitCalls = [...source.matchAll(/useActionToast\(([^)]+)\)/g)]
            .filter(match => match[1].split(',').length < 3);
        assert.deepEqual(implicitCalls, [], `${page} debe pasar un tipo explícito a useActionToast`);
    }
});

test('ECOMM-148 y ECOMM-178: aprobar el pago no abre el modal «Pago confirmado»', () => {
    markHandled(42);
    assert.equal(wasHandled('42'), true);
    assert.equal(wasHandled(43), false);
    assert.equal(wasHandled(null), false);
    const dispatch = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(dispatch, /reviewWarehousePayment\(orderId: \$id, approve: true\) \}`, \{ id: order\.id \}\); markHandled\(order\.id\); \}/);
    const notice = read('src/plugins/warehouse/dashboard/pending-review-notice.tsx');
    assert.match(notice, /export const MODAL_KINDS = \['NEW_ORDER', 'PAYMENT_PROOF'\];/);
    // ECOMM-178: el pago aprobado en esta pestaña no abre el modal; el de PayPal (u otro usuario) sí lo abre.
    assert.match(notice, /const forModal = fresh\.filter\(item => opensModal\(item, wasHandled\)\);/);
    assert.match(notice, /\(item\.kind === 'PAYMENT_CONFIRMED' && !handled\(item\.orderId\)\)/);
});

test('ECOMM-148: un documento de cada tipo por pedido, con índice único', () => {
    assert.match(read('src/migrations/1791779500000-dispatch-document-one-per-kind.ts'), /CREATE UNIQUE INDEX "UQ_warehouse_dispatch_document_order_kind" ON "warehouse_dispatch_document" \("orderId", "kind"\)/);
    assert.match(read('src/plugins/warehouse/entities/warehouse-dispatch-document.entity.ts'), /@Index\('UQ_warehouse_dispatch_document_order_kind', \['orderId', 'kind'\], \{ unique: true \}\)/);
    const service = read('src/plugins/warehouse/services/warehouse.service.ts');
    assert.match(service, /if \(\(error as \{ code\?: string \}\)\.code === '23505'\) throw new UserInputError\(taken\);/, 'dos subidas a la vez');
    const page = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(page, /const document = \(info\?\.documents \?\? \[\]\)\.find\(item => item\.kind === kind\);/);
    assert.match(page, /data-document-slot=\{kind\}/);
});
