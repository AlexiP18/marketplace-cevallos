const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const model = require('../src/plugins/statistics/dashboard/statistics-model');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/statistics/dashboard', file), 'utf8');

test('el promedio móvil espera la ventana completa y luego promedia los últimos períodos', () => {
    assert.deepEqual(model.movingAverage([10, 20, 30, 40, 50], 3), [null, null, 20, 30, 40]);
    assert.deepEqual(model.movingAverage([5, 5], 7), [null, null]);
    assert.deepEqual(model.movingAverage([1, 2], 1), [1, 2]);
    assert.deepEqual(model.movingAverage([], 4), []);
    assert.equal(model.movingAverage([1, 2, 2], 3)[2], 2, 'redondea al centavo entero');
    assert.deepEqual(
        Object.fromEntries(Object.entries(model.MOVING_WINDOW).map(([key, value]) => [key, value.size])),
        { day: 7, week: 4, month: 3 },
    );
});

test('la tendencia sigue la comparación del período anterior y el promedio diario omite días sin pedidos', () => {
    assert.equal(model.trend(100, 150), 'up');
    assert.equal(model.trend(150, 100), 'down');
    assert.equal(model.trend(0, 0), 'flat');
    assert.equal(model.trend(0, 5), 'up');
    assert.deepEqual(
        model.averagePerOrder([
            { date: '2026-12-01', orderCount: 2, pairCount: 3, articleSales: 5001 },
            { date: '2026-12-02', orderCount: 0, pairCount: 0, articleSales: 0 },
        ]),
        [2501, null],
    );
});

test('la dona muestra las cinco categorías con más pares y suma el resto en «Otros»', () => {
    const segments = [
        ['Casual', 9], ['Formal', 30], ['Deportivo', 12], ['Botín', 0], ['Sandalia', 4], ['Mocasín', 7], ['Escolar', 3], ['', 5], ['Bota', 2],
    ].map(([value, pairCount]) => ({ dimension: 'style', value, pairCount, stockAvailable: 1 }));
    segments.push({ dimension: 'gender', value: 'Mujer', pairCount: 50, stockAvailable: 1 });
    const slices = model.segmentSlices(segments, 'style');
    assert.deepEqual(slices.map(slice => [slice.label, slice.pairCount]), [
        ['Formal', 30], ['Deportivo', 12], ['Casual', 9], ['Mocasín', 7], ['Sin dato', 5], ['Otros', 9],
    ]);
    assert.equal(slices.at(-1).others, 3, '«Otros» agrupa Sandalia, Escolar y Bota; Botín sin ventas no aparece');
    assert.equal(slices.reduce((sum, slice) => sum + slice.pairCount, 0), 72, 'el total de la dona es el de la tabla');
    assert.deepEqual(model.segmentSlices(segments, 'upper'), []);
    assert.equal(model.segmentSlices(segments, 'gender').length, 1);
    assert.equal(model.percentOf(19, 50), 38);
    assert.equal(model.percentOf(3, 0), 0);
});

test('Resumen: cada tarjeta lleva su curva diaria y «Evolución de ventas» suma el promedio móvil con su tabla', () => {
    const summary = read('components/summary-tab.tsx');
    assert.match(summary, /<KpiSparkline values=\{card\.series\} trend=\{card\.trend\}/);
    for (const key of ['sales', 'orders', 'pairs', 'average']) assert.match(summary, new RegExp(`key: '${key}'`));
    assert.match(summary, /average: averagePerOrder\(days\)/);
    assert.match(summary, /\[days\],\n    \);/, 'las series se memorizan por día para no reiniciar la animación');
    assert.match(summary, /\}, \[chart, span\.size\]\);/);
    assert.match(summary, /<ComposedChart data=\{data\}>/);
    assert.match(summary, /dataKey="movingAverage"/);
    assert.match(summary, /<details className="group mt-3 text-sm" data-sales-table>/);
    assert.doesNotMatch(summary, /BarChart/);
    assert.match(read('statistics-page.tsx'), /chart=\{chart\} days=\{report\.days\}/);
    const sparkline = read('components/kpi-sparkline.tsx');
    assert.match(sparkline, /<span className="sr-only">\{summary\}<\/span>/);
    assert.match(sparkline, /aria-hidden="true"/);
    assert.match(sparkline, /const sparse = values\.filter\(value => value !== null\)\.length <= 3;/);
});

test('la dona del superadministrador se reinicia al cambiar de atributo y su leyenda es accionable', () => {
    assert.match(read('components/general-tabs.tsx'), /<SegmentDonut key=\{generalDimension\} segments=\{report\.segments\} dimension=\{generalDimension\} \/>/);
    const donut = read('components/segment-donut.tsx');
    assert.match(donut, /aria-pressed=\{shown\}/);
    assert.match(donut, /min-h-11/);
    assert.match(donut, /de \$\{total\.toLocaleString\('es-EC'\)\} pares \(\$\{percentOf/);
    assert.match(donut, /Mostrar todas/);
    assert.match(read('components/channel-tabs.tsx'), /^(?![\s\S]*SegmentDonut)/, 'la vista del taller no cambia');
});

test('las animaciones duran 400 ms como máximo y respetan «reducir movimiento»', () => {
    const motion = read('components/chart-motion.ts');
    assert.match(motion, /CHART_ANIMATION_MS = 400;/);
    assert.match(motion, /prefers-reduced-motion: reduce/);
    assert.match(motion, /isAnimationActive: !reduce/);
    for (const file of ['components/summary-tab.tsx', 'components/kpi-sparkline.tsx', 'components/segment-donut.tsx']) {
        const source = read(file);
        assert.match(source, /useChartMotion\(\)/, file);
        assert.doesNotMatch(source, /animationDuration=\{?\d/, `${file} no fija duraciones propias`);
    }
});
