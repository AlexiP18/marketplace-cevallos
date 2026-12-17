/** ECOMM-230: estado del espacio de imágenes del sistema, sin dependencias para probarlo en el servidor. */
export type StorageNumbers = { storageUsedBytes: number; storageQuotaBytes: number; connected: boolean };

/** Igual que `formatGigabytes` del servidor: GB, o MB por debajo de 1 GB. */
export const gigabytes = (bytes: number) => bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toLocaleString('es-EC', { maximumFractionDigits: 2 })} GB`
    : `${(bytes / 1024 ** 2).toLocaleString('es-EC', { maximumFractionDigits: 1 })} MB`;

/**
 * Desde el 80 % se sugiere Cloudinary (ECOMM-105). La subida al sistema se detiene al llenarse solo si no hay
 * Cloudinary conectado, igual que `WorkshopStorageService.assertCanUpload`.
 */
export function storageState({ storageUsedBytes, storageQuotaBytes, connected }: StorageNumbers) {
    const raw = storageQuotaBytes > 0 ? storageUsedBytes / storageQuotaBytes : 0;
    const ratio = Math.min(1, Math.max(0, raw));
    const level: 'ok' | 'low' | 'full' = raw >= 1 ? 'full' : raw >= 0.8 ? 'low' : 'ok';
    return { ratio, percent: Math.min(100, Math.floor(raw * 100)), level, uploadsPaused: level === 'full' && !connected };
}
