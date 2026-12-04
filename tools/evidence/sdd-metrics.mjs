/**
 * ECOMM-188: métricas descriptivas de entrega del proyecto con SDD (OpenSpec) e IA, desde git y openspec/.
 * Son métricas del propio proyecto: no hay grupo de control sin IA, así que no miden un efecto causal de la IA.
 *
 * Uso: node tools/evidence/sdd-metrics.mjs <salida.json> [--ref=HEAD] [--run]
 *   --ref  revisión a analizar (por omisión HEAD).
 *   --run  además ejecuta las suites sin base de datos y `npm run spec:validate`, y guarda sus totales.
 * No escribe en el repositorio ni publica nada; no guarda correos de los autores.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const output = args.find(arg => !arg.startsWith('--'));
if (!output) throw new Error('Uso: node tools/evidence/sdd-metrics.mjs <salida.json> [--ref=HEAD] [--run]');
const ref = (args.find(arg => arg.startsWith('--ref=')) || '--ref=HEAD').slice(6);
const git = (...params) => execFileSync('git', params, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim();
const lines = text => (text ? text.split('\n') : []);

// Árbol de la revisión analizada, para no depender de archivos sin commit.
const tree = lines(git('ls-tree', '-r', '--name-only', ref));
const blobLines = file => { const text = git('show', `${ref}:${file}`); return text ? text.split('\n').length : 0; };
const countLines = files => files.reduce((sum, file) => sum + blobLines(file), 0);

const median = values => { const s = [...values].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const mean = values => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

// 1. Historial.
const commits = lines(git('log', ref, '--format=%H%x1f%aI%x1f%cI%x1f%P%x1f%s%x1f%(trailers:key=Co-Authored-By,valueonly,separator=%x1e)')).map(row => {
    const [sha, authorDate, commitDate, parents, subject, coauthors] = row.split('\x1f');
    return { sha, authorDate, commitDate, merge: parents.split(' ').filter(Boolean).length > 1, subject, coauthors: coauthors ? coauthors.split('\x1e').map(value => value.replace(/<[^>]*>/, '').trim()).filter(Boolean) : [] };
});
const byDate = [...commits].sort((a, b) => a.authorDate.localeCompare(b.authorDate));
const mergeMessages = lines(git('log', ref, '--merges', '--format=%B%x1d')).join('\n').split('\x1d');
const mrNumbers = new Set(mergeMessages.flatMap(message => [...message.matchAll(/See merge request [^\s!]*!(\d+)/g)].map(match => match[1])));
const prNumbers = new Set(mergeMessages.flatMap(message => [...message.matchAll(/Merge pull request #(\d+)/g)].map(match => match[1])));
const authors = new Set(lines(git('log', ref, '--format=%aE')).map(email => email.toLowerCase()));
const nonMerge = commits.filter(commit => !commit.merge);
const TYPES = ['feat', 'fix', 'chore', 'test', 'docs', 'refactor', 'perf', 'ci', 'style', 'build', 'revert'];
const types = Object.fromEntries(TYPES.map(type => [type, 0]));
let unconventional = 0;
for (const commit of nonMerge) {
    const match = commit.subject.match(/^([a-z]+)(\([^)]*\))?!?:\s/);
    if (match && match[1] in types) types[match[1]]++; else unconventional++;
}
const coauthored = name => nonMerge.filter(commit => commit.coauthors.some(value => value.toLowerCase().includes(name))).length;

// 2. OpenSpec.
const specFiles = tree.filter(file => /^openspec\/specs\/[^/]+\/spec\.md$/.test(file));
const specText = specFiles.map(file => git('show', `${ref}:${file}`)).join('\n');
const archiveDirs = [...new Set(tree.filter(file => file.startsWith('openspec/changes/archive/')).map(file => file.split('/')[3]))].sort();
const activeChanges = [...new Set(tree.filter(file => /^openspec\/changes\/(?!archive\/)[^/]+\//.test(file)).map(file => file.split('/')[2]))].sort();
const openspecMd = tree.filter(file => file.startsWith('openspec/') && file.endsWith('.md'));

// Duración de cada cambio archivado: primer commit que crea archivos del cambio (activo o archivado) hasta el commit que
// crea su carpeta en archive/. Solo cuenta lo trazable por git; los cambios creados ya archivados duran 0.
const firstAdded = pathspec => { const out = lines(git('log', ref, '--diff-filter=A', '--format=%aI', '--reverse', '--', pathspec)); return out[0] || null; };
const durations = archiveDirs.map(dir => {
    const name = dir.replace(/^\d{4}-\d{2}-\d{2}-/, '');
    const archivedAt = firstAdded(`openspec/changes/archive/${dir}`);
    const startedCandidates = [firstAdded(`openspec/changes/${name}`), archivedAt].filter(Boolean).sort();
    const startedAt = startedCandidates[0] || null;
    const hours = startedAt && archivedAt ? (Date.parse(archivedAt) - Date.parse(startedAt)) / 3_600_000 : null;
    // Método B: fecha `created` del .openspec.yaml (solo día) hasta el día del commit de archivo.
    const meta = tree.includes(`openspec/changes/archive/${dir}/.openspec.yaml`) ? git('show', `${ref}:openspec/changes/archive/${dir}/.openspec.yaml`) : '';
    const created = meta.match(/^created:\s*(\d{4}-\d{2}-\d{2})/m)?.[1] || null;
    const createdDays = created && archivedAt ? (Date.parse(archivedAt.slice(0, 10)) - Date.parse(created)) / 86_400_000 : null;
    // Método C: primer commit que cita el issue (ECOMM-<n>) en el asunto hasta el commit de archivo.
    const issue = name.match(/^ecomm-(\d+)/i)?.[1];
    const issueCommits = issue ? commits.filter(commit => new RegExp(`ECOMM-${issue}(?!\\d)`, 'i').test(commit.subject)).map(commit => commit.authorDate).sort() : [];
    const issueStartedAt = issueCommits[0] || null;
    const issueHours = issueStartedAt && archivedAt ? (Date.parse(archivedAt) - Date.parse(issueStartedAt)) / 3_600_000 : null;
    return { change: dir, startedAt, archivedAt, hours, archivedDirectly: startedAt === archivedAt, created, createdDays, issue: issue ? `ECOMM-${issue}` : null, issueStartedAt, issueHours };
});
const withCreated = durations.filter(row => row.createdDays !== null && row.createdDays >= 0);
const withIssue = durations.filter(row => row.issueHours !== null && row.issueHours >= 0);
const traced = durations.filter(row => row.hours !== null);
const beforeArchive = traced.filter(row => !row.archivedDirectly);

// 3. Código y pruebas.
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|css|scss)$/;
const generated = file => /graphql-env\.d\.ts$|\/gql\/|\/generated\//.test(file);
const src = tree.filter(file => /^apps\/(server|storefront)\/src\//.test(file) && CODE.test(file));
const srcNoGenerated = src.filter(file => !generated(file));
const tests = tree.filter(file => (/^apps\/server\/test\//.test(file) || /^apps\/storefront\/(tests|e2e)\//.test(file) || /^deploy\/production\/.*\.test\.mjs$/.test(file)) && CODE.test(file));
const testFiles = {
    serverUnit: tree.filter(file => /^apps\/server\/test\/.*\.test\.cjs$/.test(file)).length,
    serverIntegration: tree.filter(file => /^apps\/server\/test\/.*\.integration\.ts$/.test(file)).length,
    serverCampaignsAndBenchmarks: tree.filter(file => /^apps\/server\/test\/.*\.(campaign|benchmark)\.ts$/.test(file)).length,
    storefrontUnit: tree.filter(file => /^apps\/storefront\/tests\/.*\.test\.mjs$/.test(file)).length,
    storefrontE2e: tree.filter(file => /^apps\/storefront\/e2e\/.*\.spec\.ts$/.test(file)).length,
    deployment: tree.filter(file => /^deploy\/production\/.*\.test\.mjs$/.test(file)).length,
};

// 4. Ejecuciones opcionales (sin base de datos): totales de node --test y validación de OpenSpec.
function runSuite(name, command, commandArgs, cwd, env = {}) {
    const started = Date.now();
    const result = spawnSync(command, commandArgs, { cwd: path.join(root, cwd), env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const text = `${result.stdout}\n${result.stderr}`;
    const pick = key => { const match = text.match(new RegExp(`^# ${key} (\\d+)`, 'm')); return match ? Number(match[1]) : null; };
    const spec = text.match(/Totals: (\d+) passed, (\d+) failed \((\d+) items\)/g) || [];
    return { name, command: [command, ...commandArgs].join(' '), cwd, exitCode: result.status, seconds: (Date.now() - started) / 1000,
        tests: pick('tests'), pass: pick('pass'), fail: pick('fail'), specTotals: spec };
}
const runs = args.includes('--run') ? [
    runSuite('servidor, node --test', process.execPath, ['--test', ...readdirSync(path.join(root, 'apps/server/test')).filter(file => file.endsWith('.test.cjs')).map(file => `test/${file}`)], 'apps/server', { APP_ENV: 'dev', JWT_SECRET: 'ci-only-jwt-secret-not-used-anywhere-else-0001' }),
    runSuite('tienda, node --test', 'npm', ['test'], 'apps/storefront'),
    runSuite('despliegue, node --test', 'npm', ['run', 'test:deployment'], '.'),
    runSuite('OpenSpec, spec:validate', 'npm', ['run', 'spec:validate'], '.', { OPENSPEC_TELEMETRY: '0' }),
] : [];

const report = {
    generatedAt: new Date().toISOString(),
    ref, sha: git('rev-parse', ref),
    disclaimer: 'Métricas descriptivas de entrega de este proyecto, desarrollado con especificaciones OpenSpec (SDD) y asistentes de IA. No hay grupo de control sin IA ni línea base comparable: no permiten atribuir causalidad a la IA ni a SDD.',
    repository: {
        firstCommitAt: byDate[0].authorDate, lastCommitAt: byDate[byDate.length - 1].authorDate,
        spanDays: (Date.parse(byDate[byDate.length - 1].authorDate) - Date.parse(byDate[0].authorDate)) / 86_400_000,
        commits: commits.length, mergeCommits: commits.length - nonMerge.length, nonMergeCommits: nonMerge.length,
        mergedGitLabMergeRequests: mrNumbers.size, mergedGitHubPullRequests: prNumbers.size, authors: authors.size,
        commitsCoAuthoredByClaude: coauthored('claude'), coAuthorTrailerNote: 'Cuenta solo commits con el trailer Co-Authored-By; el trabajo con IA sin ese trailer (otras herramientas o sesiones) no aparece, así que es un límite inferior.',
    },
    conventionalCommits: { ...types, unconventional, reworkRate: types.fix / (types.feat + types.fix), reworkRateFormula: 'fix / (feat + fix), sobre commits que no son merge' },
    openspec: {
        activeSpecs: specFiles.length, requirements: (specText.match(/^### Requirement:/gm) || []).length, scenarios: (specText.match(/^#### Scenario:/gm) || []).length,
        archivedChanges: archiveDirs.length, activeChanges: activeChanges.length, activeChangeNames: activeChanges,
        specLines: countLines(specFiles), openspecMarkdownLines: countLines(openspecMd), openspecMarkdownFiles: openspecMd.length,
        changeDurations: {
            traced: traced.length, archivedDirectly: traced.length - beforeArchive.length,
            medianHoursAll: median(traced.map(row => row.hours)), meanHoursAll: mean(traced.map(row => row.hours)),
            medianHoursBeforeArchive: median(beforeArchive.map(row => row.hours)), meanHoursBeforeArchive: mean(beforeArchive.map(row => row.hours)),
            method: 'A: inicio = primer commit que agrega archivos en openspec/changes/<nombre> o en su carpeta archivada; cierre = primer commit que agrega openspec/changes/archive/<fecha>-<nombre>. Fecha de autor.',
            byCreatedField: { n: withCreated.length, medianDays: median(withCreated.map(row => row.createdDays)), meanDays: mean(withCreated.map(row => row.createdDays)), negativeExcluded: durations.filter(row => row.createdDays !== null && row.createdDays < 0).length,
                method: 'B: días entre `created` de .openspec.yaml y el día (fecha de autor) del commit de archivo.' },
            byIssueCommits: { n: withIssue.length, medianHours: median(withIssue.map(row => row.issueHours)), meanHours: mean(withIssue.map(row => row.issueHours)), withoutIssueCommits: durations.filter(row => row.issueHours === null).length, negativeExcluded: durations.filter(row => row.issueHours !== null && row.issueHours < 0).length,
                method: 'C: horas entre el primer commit cuyo asunto cita el issue ECOMM-<n> del nombre del cambio y el commit de archivo. Un issue con varios cambios comparte el mismo inicio.' },
            rows: durations,
        },
    },
    code: {
        sourceFiles: src.length, sourceLines: countLines(src), sourceFilesWithoutGenerated: srcNoGenerated.length, sourceLinesWithoutGenerated: countLines(srcNoGenerated),
        testFiles: tests.length, testLines: countLines(tests), testFilesByKind: testFiles,
        specToSourceRatio: null, testToSourceRatio: null,
        scope: 'src: apps/server/src y apps/storefront/src (.ts .tsx .js .jsx .mjs .cjs .css .scss); pruebas: apps/server/test, apps/storefront/tests, apps/storefront/e2e y deploy/production/*.test.mjs. Generados: graphql-env.d.ts, /gql/ y /generated/.',
    },
    runs,
};
report.code.specToSourceRatio = report.openspec.specLines / report.code.sourceLinesWithoutGenerated;
report.code.testToSourceRatio = report.code.testLines / report.code.sourceLinesWithoutGenerated;
writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
const r = report.repository;
console.log(`${report.sha} ${r.firstCommitAt} -> ${r.lastCommitAt}: ${r.commits} commits, ${r.mergedGitLabMergeRequests} MR de GitLab, ${r.authors} autores; ${report.openspec.activeSpecs} specs, ${report.openspec.archivedChanges} cambios archivados; retrabajo ${(report.conventionalCommits.reworkRate * 100).toFixed(2)} %`);
for (const run of runs) console.log(`${run.name}: exit ${run.exitCode}, tests ${run.tests}, pass ${run.pass}, fail ${run.fail} ${run.specTotals.join(' ')}`);
if (runs.some(run => run.exitCode !== 0)) process.exitCode = 1;
