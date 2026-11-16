import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-82: cédula o RUC del cliente y marca de las líneas que vienen de una curva mayorista. */
export class CustomerIdentity1791777400000 implements MigrationInterface {
    async up(runner: QueryRunner) {
        await runner.query(`ALTER TABLE customer ADD COLUMN IF NOT EXISTS "customFieldsIdentificacion" varchar(255)`);
        await runner.query(`ALTER TABLE order_line ADD COLUMN IF NOT EXISTS "customFieldsCurvamayorista" boolean NOT NULL DEFAULT false`);
    }

    async down(runner: QueryRunner) {
        await runner.query(`ALTER TABLE order_line DROP COLUMN IF EXISTS "customFieldsCurvamayorista"`);
        await runner.query(`ALTER TABLE customer DROP COLUMN IF EXISTS "customFieldsIdentificacion"`);
    }
}
