import { api, LS_KEY_SELECTED_CHANNEL_TOKEN, LS_KEY_SESSION_TOKEN } from '@vendure/dashboard';

/** Estado de un archivo en generación: en cola o generándose, con su avance de 0 a 100 (ECOMM-142). */
export type WorkerFileProgress = { state: string; progress: number };

export async function generateWorkerFile(kind: 'labels' | 'report', variables: Record<string, unknown>, cancelled = () => false, onProgress?: (progress: WorkerFileProgress) => void) {
    const mutation = kind === 'labels'
        ? 'mutation Labels($input: JSON!) { generateMarketplaceLabels(input: $input) { id } }'
        : 'mutation Report($startDate: DateTime!, $endDate: DateTime!) { generateMarketplaceReport(startDate: $startDate, endDate: $endDate) { id } }';
    const response = await api.mutate(mutation, variables) as Record<string, { id: string }>;
    const id = response[kind === 'labels' ? 'generateMarketplaceLabels' : 'generateMarketplaceReport'].id;
    for (let attempt = 0; attempt < 300; attempt++) {
        if (cancelled()) throw new Error('Generación cancelada en esta vista.');
        const status = await api.query('query FileJob($id: ID!) { marketplaceFileJob(id: $id) { state progress message result downloadUrl } }', { id }) as { marketplaceFileJob: { state: string; progress?: number | null; message?: string; result?: any; downloadUrl?: string } };
        const job = status.marketplaceFileJob;
        onProgress?.({ state: job.state, progress: Math.max(0, Math.min(100, job.progress ?? 0)) });
        if (job.state === 'failed') throw new Error(job.message || 'No se pudo generar el archivo.');
        // ECOMM-210: sin el resultado el trabajo no está listo para esta vista; se consulta de nuevo.
        if (job.state === 'completed' && job.downloadUrl && job.result) {
            const file = await fetch(job.downloadUrl, { headers: { Authorization: `Bearer ${localStorage.getItem(LS_KEY_SESSION_TOKEN) || ''}`, 'vendure-token': localStorage.getItem(LS_KEY_SELECTED_CHANNEL_TOKEN) || '' } });
            if (!file.ok) throw new Error('No se pudo descargar el archivo del almacén.');
            return { id, blob: await file.blob(), result: job.result };
        }
        // Las primeras consultas, más seguidas: un lote chico termina en menos de un segundo.
        await new Promise(resolve => window.setTimeout(resolve, attempt < 5 ? 400 : 1000));
    }
    throw new Error('El archivo sigue en cola. Comprueba que el Worker esté activo y vuelve a intentar.');
}
