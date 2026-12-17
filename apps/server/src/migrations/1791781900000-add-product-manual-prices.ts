import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-239: PVP escritos a mano por configuración (rango de talla, capellada y suela) en la tabla de precios. */
export class AddProductManualPrices1791781900000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "product" ADD COLUMN IF NOT EXISTS "customFieldsPreciosmanuales" jsonb`);
    }
    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "product" DROP COLUMN IF EXISTS "customFieldsPreciosmanuales"`);
    }
}
