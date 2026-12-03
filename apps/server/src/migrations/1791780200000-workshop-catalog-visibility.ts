import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-187: el taller oculta valores de sus listas o elimina, solo para él, valores comunes. */
export class WorkshopCatalogVisibility1791780200000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "workshop_catalog_value" ADD "hidden" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "workshop_catalog_value" ADD "removed" boolean NOT NULL DEFAULT false`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "workshop_catalog_value" DROP COLUMN "removed"`);
        await queryRunner.query(`ALTER TABLE "workshop_catalog_value" DROP COLUMN "hidden"`);
    }
}
