/**
 * ECOMM-214: aviso de posible ingreso repetido. Lo usan los dos formularios que registran un ingreso: «Reponer o ajustar
 * stock» (Bodega) y «Gestionar variantes» (Catálogo).
 */
export const similarReceiptsQuery = `query WarehouseSimilarReceipts($items: [WarehouseSimilarReceiptInput!]!) { warehouseSimilarReceipts(items: $items) { variantId sku quantity minutesAgo reason } }`;
export type SimilarReceipt = { variantId: string; sku: string; quantity: number; minutesAgo: number; reason: string };

function agoText(minutes: number) {
    if (minutes < 1) return 'hace un momento';
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`;
}

/** Texto del aviso: detalla hasta tres ingresos y cuenta el resto. */
export function similarReceiptsText(rows: readonly SimilarReceipt[]) {
    const shown = rows.slice(0, 3).map(row => `${row.quantity === 1 ? '1 par' : `${row.quantity} pares`} de ${row.sku} ${agoText(row.minutesAgo)} («${row.reason}»)`);
    const rest = rows.length - shown.length;
    return `Ya se ${rows.length === 1 && rows[0].quantity === 1 ? 'registró' : 'registraron'} ${shown.join('; ')}${rest > 0 ? ` y ${rest} más` : ''}. Si es la misma entrega, no la registres otra vez: el stock se contaría dos veces.`;
}
