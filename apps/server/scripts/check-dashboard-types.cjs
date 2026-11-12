// Tipa las extensiones del dashboard. tsconfig.dashboard.json compila además las fuentes del SDK de
// Vendure (alias @/vdb/*), que carecen de los módulos virtuales generados por Vite y producen errores
// ajenos. Solo fallan los errores de este paquete; los del SDK se cuentan y se muestran como aviso.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const tsc = require.resolve('typescript/bin/tsc', { paths: [root] });
const result = spawnSync(process.execPath, [tsc, '--project', 'tsconfig.dashboard.json', '--noEmit', '--pretty', 'false'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (result.error) throw result.error;

const errors = `${result.stdout}${result.stderr}`.split('\n').filter(line => /\berror TS\d+:/.test(line));
const own = errors.filter(line => !line.includes('node_modules/'));
const external = errors.length - own.length;
if (own.length) {
    console.error(own.join('\n'));
    console.error(`\n${own.length} error(es) de tipos en las extensiones del dashboard.`);
    process.exit(1);
}
if (!errors.length && result.status) { console.error('tsc falló sin informar errores de tipos.'); process.exit(result.status); }
console.log(`Dashboard sin errores de tipos propios (${external} ajenos del SDK de Vendure omitidos).`);
