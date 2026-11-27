import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-150: cobertura de la entrega propia de cada almacén (provincias o cantones, con su costo o gratis). */
export class OwnDeliveryCoverage1791779600000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shipping_carrier" ADD COLUMN "coverage" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shipping_carrier" DROP COLUMN "coverage"`);
    }
}
