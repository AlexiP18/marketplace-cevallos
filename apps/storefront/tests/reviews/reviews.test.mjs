import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('features/reviews/rating.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const {starFill, distributionRows, reviewFormError, reviewTag, REVIEW_LIMITS} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('redondea el promedio a media estrella (ECOMM-78)', () => {
    assert.deepEqual(starFill(4.3), ['full', 'full', 'full', 'full', 'half']);
    assert.deepEqual(starFill(4.2), ['full', 'full', 'full', 'full', 'empty']);
    assert.deepEqual(starFill(0), ['empty', 'empty', 'empty', 'empty', 'empty']);
    assert.deepEqual(starFill(9), ['full', 'full', 'full', 'full', 'full']);
    assert.deepEqual(starFill(Number.NaN), ['empty', 'empty', 'empty', 'empty', 'empty']);
});

test('ordena la distribución de 5 a 1 estrellas con su porcentaje', () => {
    assert.deepEqual(distributionRows([0, 0, 1, 1, 2]), [
        {stars: 5, count: 2, percent: 50}, {stars: 4, count: 1, percent: 25}, {stars: 3, count: 1, percent: 25},
        {stars: 2, count: 0, percent: 0}, {stars: 1, count: 0, percent: 0},
    ]);
    assert.ok(distributionRows([0, 0, 0, 0, 0]).every(row => row.percent === 0));
});

test('valida la calificación y los textos antes de enviar (el servidor es la autoridad)', () => {
    const body = 'Muy cómodos y la talla exacta.';
    assert.equal(reviewFormError(0, body), 'rating');
    assert.equal(reviewFormError(4.5, body), 'rating');
    assert.equal(reviewFormError(5, '  corto   '), 'bodyShort');
    assert.equal(reviewFormError(5, 'x'.repeat(REVIEW_LIMITS.bodyMax + 1)), 'bodyLong');
    assert.equal(reviewFormError(5, body, 'x'.repeat(REVIEW_LIMITS.titleMax + 1)), 'titleLong');
    assert.equal(reviewFormError(5, body, 'Excelentes'), null);
    assert.equal(reviewTag('PRODUCT', '88'), 'reviews-product-88');
    assert.equal(reviewTag('WORKSHOP', 'nike'), 'reviews-workshop-nike');
});

test('los límites de la tienda coinciden con los del servidor', () => {
    const server = readFileSync(new URL('../../../server/src/plugins/reviews/review-rules.ts', import.meta.url), 'utf8');
    for (const key of ['titleMax', 'bodyMin', 'bodyMax']) {
        assert.match(server, new RegExp(`${key}: ${REVIEW_LIMITS[key]}\\b`), key);
    }
});

test('la ficha de producto y la página del taller muestran las opiniones', () => {
    const product = read('features/products/routes/page.tsx');
    assert.match(product, /<ReviewSection kind="PRODUCT" reviewKey=\{String\(product\.id\)\}/);
    assert.match(product, /<RatingBadge kind="PRODUCT"/);
    const workshop = read('features/seller/workshops/routes/detail-page.tsx');
    assert.match(workshop, /<ReviewSection kind="WORKSHOP" reviewKey=\{workshop\.slug\}/);
    assert.match(workshop, /<RatingBadge kind="WORKSHOP"/);
    assert.match(read('site/i18n/messages.ts'), /reviewsMessageLoaders/);
});

test('solo se pide la sesión para la elegibilidad y las acciones; la lista pública va en caché', () => {
    const data = read('features/reviews/data.ts');
    const list = data.slice(data.indexOf('export async function getReviews'), data.indexOf('export async function getReviewEligibility'));
    assert.match(list, /'use cache'/);
    assert.doesNotMatch(list, /useAuthToken/);
    assert.match(data.slice(data.indexOf('export async function getReviewEligibility')), /useAuthToken: true/);
    const actions = read('features/reviews/actions.ts');
    assert.equal((actions.match(/useAuthToken: true/g) ?? []).length, 3);
    assert.equal((actions.match(/updateTag\(reviewTag/g) ?? []).length, 2);
});
