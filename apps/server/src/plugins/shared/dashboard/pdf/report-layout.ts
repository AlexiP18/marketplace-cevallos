/**
 * Ancho de cada columna como fracción de la tabla (ECOMM-86): según el texto más largo de la columna (encabezado y
 * primeras filas), entre 0,6 y 3 veces el promedio, para que una columna de nombres no aplaste a las de números.
 * Módulo puro (probado en test/pdf-documents.test.cjs).
 */
export function columnFractions(columns: readonly string[], rows: ReadonlyArray<ReadonlyArray<string | number>>, sample = 200): number[] {
    if (!columns.length) return [];
    const lengths = columns.map((column, index) => Math.max(
        Math.min(column.length, 24),
        ...rows.slice(0, sample).map(row => Math.min(String(row[index] ?? '').length, 60)),
        1,
    ));
    const average = lengths.reduce((sum, value) => sum + value, 0) / lengths.length;
    const weights = lengths.map(length => Math.min(3, Math.max(0.6, length / average)));
    const total = weights.reduce((sum, value) => sum + value, 0);
    return weights.map(weight => Math.round((weight / total) * 10000) / 10000);
}

/**
 * Texto para los metadatos del PDF (título, autor, asunto). Forme 0.25 los escribe en UTF-8 sin marcarlos y los
 * lectores muestran «reposiciÃ³n»; el texto visible no tiene ese problema. Se quitan tildes y se cambian los signos
 * que no son ASCII («—», «·») por un guion.
 */
export function pdfMetadata(text: string): string {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*[^\x20-\x7e]+\s*/g, ' - ').replace(/\s+/g, ' ').trim();
}

/** Fecha y hora de generación en Ecuador. */
export function generatedAt(date = new Date()): string {
    return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' }).format(date);
}
