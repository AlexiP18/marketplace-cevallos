import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

export async function verifyDeployment(revision, execution, environmentUrl, request = fetch) {
    if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('SHA de entrega inválido');
    if (execution?.exit_code !== 0) throw new Error('La comprobación de servicios en el servidor falló');
    if (execution.output?.trim() !== revision) throw new Error('La revisión activa en el servidor no coincide con el commit enviado');
    const base = new URL(environmentUrl);
    if (base.protocol !== 'https:' || base.username || base.password) throw new Error('La entrega requiere una URL HTTPS sin credenciales');

    const checks = await Promise.all([
        ['storefront', '/'], ['dashboard', '/dashboard'], ['shopApi', '/shop-api'],
    ].map(async ([name, path]) => {
        const api = name === 'shopApi';
        const options = api ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Apollo-Require-Preflight': 'true' },
            body: JSON.stringify({ query: '{ __typename }' }),
        } : {};
        let response;
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                response = await request(new URL(path, base), { ...options, signal: AbortSignal.timeout(15000) });
                if (![502, 503, 504].includes(response.status) ||
                    new URL(response.url).origin !== base.origin || attempt === 3) break;
                await response.body?.cancel();
            } catch (error) {
                if (attempt === 3) throw error;
            }
            await delay(2000);
        }
        if (!response.ok || new URL(response.url).origin !== base.origin) {
            throw new Error(`${name}: respuesta HTTP u origen inesperado (${response.status})`);
        }
        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes(api ? 'application/json' : 'text/html')) {
            throw new Error(`${name}: tipo de contenido inesperado`);
        }
        if (api) {
            const result = await response.json();
            if (result.data?.__typename !== 'Query' || result.errors?.length) {
                throw new Error('Shop API: respuesta GraphQL inválida');
            }
        } else {
            await response.body?.cancel();
        }
        return [name, { status: response.status, url: response.url }];
    }));
    return { services: 'active', ...Object.fromEntries(checks) };
}

async function main() {
    const [revision, executionFile] = process.argv.slice(2);
    if (!executionFile) throw new Error('Uso: node verify-deployment.mjs <sha> <resultado-servidor.json>');
    const execution = JSON.parse(await readFile(executionFile, 'utf8'));
    const environmentUrl = process.env.CI_ENVIRONMENT_URL || 'https://marketplace-cevallos.com';
    const checks = await verifyDeployment(revision, execution, environmentUrl);
    const projectUrl = process.env.CI_PROJECT_URL || 'https://gitlab.com/developer_joelpp/marketplace-cevallos';
    console.log(JSON.stringify({
        revision, verifiedAt: new Date().toISOString(), environmentUrl,
        machine: 'oracle-cevallos-marketplace', region: 'us-ashburn-1', checks,
        commitUrl: `${projectUrl}/-/commit/${revision}`,
        pipelineUrl: process.env.CI_PIPELINE_URL || null,
        jobUrl: process.env.CI_JOB_URL || null,
        openspecUrl: `${projectUrl}/-/tree/${revision}/openspec`,
        linearIssues: [...new Set((process.env.CI_COMMIT_MESSAGE || '').match(/\bECOMM-\d+\b/g) || [])],
    }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(error => {
        console.error(`Verificación de entrega fallida: ${error.message}`);
        process.exitCode = 1;
    });
}
