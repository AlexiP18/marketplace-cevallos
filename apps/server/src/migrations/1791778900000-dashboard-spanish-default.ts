import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-135: el dashboard arranca en español de Ecuador. Vendure 3.7 guardaba el inglés como valor por defecto en las
 * preferencias de cada usuario; esta migración pasa a `es` / `EC` a quienes lo tenían en inglés. Solo cambia el idioma de
 * la interfaz y del contenido. `down()` no puede saber quién eligió el inglés a propósito.
 */
export class DashboardSpanishDefault1791778900000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            UPDATE settings_store_entry
               SET value = (value::jsonb || '{"displayLanguage":"es","displayLocale":"EC","contentLanguage":"es"}'::jsonb)::json
             WHERE key = 'vendure.dashboard.userSettings' AND value->>'displayLanguage' = 'en'`);
    }

    public async down(): Promise<void> {
        // No se puede distinguir quién eligió el inglés a propósito.
    }
}
