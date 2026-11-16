import type { ReactElement } from 'react';

type FormeWorker = typeof import('@formepdf/core/worker');
let engine: Promise<FormeWorker> | null = null;

/**
 * Convierte un documento de Forme en un PDF en el navegador del dashboard (ECOMM-86). El motor (WASM, unos 7 MB)
 * se descarga la primera vez que se genera un PDF, no al abrir el dashboard. Se usa la entrada `worker` de Forme
 * porque permite iniciar el WASM con su URL; la entrada `browser` lo importa como módulo y Vite no lo admite sin
 * otro plugin.
 */
export async function renderPdfBlob(document: ReactElement): Promise<Blob> {
    engine ??= (async () => {
        const [core, wasm] = await Promise.all([import('@formepdf/core/worker'), import('@formepdf/core/pkg-web/forme_bg.wasm?url')]);
        await core.init(wasm.default);
        return core;
    })().catch(error => { engine = null; throw error; });
    const bytes = await (await engine).renderDocument(document);
    return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

/** Descarga un PDF ya generado con el nombre indicado. */
export function downloadPdf(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
