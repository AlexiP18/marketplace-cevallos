import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-207: código de barras corto de cada caja (`SBC` + 11 cifras al azar + dígito de control), único, para leerla
 * con una pistola 1D. Los códigos ya emitidos quedan sin él y lo reciben al reimprimir su etiqueta. El número va
 * después de 1791780900000 (ECOMM-205).
 */
export class LabelCodeBarcode1791781000000 implements MigrationInterface {
    name = 'LabelCodeBarcode1791781000000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "label_code" ADD COLUMN "barcode" character varying(15)`);
        await queryRunner.query(`ALTER TABLE "label_code" ADD CONSTRAINT "label_code_barcode_format" CHECK ("barcode" IS NULL OR "barcode" ~ '^SBC[0-9]{12}$')`);
        await queryRunner.query(`CREATE UNIQUE INDEX "label_code_barcode_unique" ON "label_code" ("barcode") WHERE "barcode" IS NOT NULL`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "label_code_barcode_unique"`);
        await queryRunner.query(`ALTER TABLE "label_code" DROP CONSTRAINT "label_code_barcode_format", DROP COLUMN "barcode"`);
    }
}
