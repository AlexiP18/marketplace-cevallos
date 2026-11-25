import type { VendureConfig } from '@vendure/core';

/**
 * ECOMM-129 (revisión de la MR): las migraciones corren sin los límites de tiempo opcionales de la API
 * (`DB_STATEMENT_TIMEOUT_MS`, `DB_IDLE_TX_TIMEOUT_MS`), para que un índice o un relleno largo no se cancele.
 */
export function migrationConfig(base: VendureConfig): VendureConfig {
    const { statement_timeout, idle_in_transaction_session_timeout, ...extra } = ((base.dbConnectionOptions as { extra?: Record<string, unknown> }).extra ?? {}) as Record<string, unknown>;
    return { ...base, dbConnectionOptions: { ...base.dbConnectionOptions, extra } as VendureConfig['dbConnectionOptions'] };
}
