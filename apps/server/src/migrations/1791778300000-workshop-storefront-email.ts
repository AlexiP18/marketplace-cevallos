import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-121: la página pública del taller muestra su correo de contacto por defecto; el taller puede ocultarlo. */
export class WorkshopStorefrontEmail1791778300000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "workshop_storefront" ADD COLUMN IF NOT EXISTS "showEmail" boolean NOT NULL DEFAULT true`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "workshop_storefront" DROP COLUMN IF EXISTS "showEmail"`);
    }
}
