import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-212: un ingreso unido reúne varios ingresos de bodega (uno por variante) con un identificador y un nombre. Los
 * ingresos, sus pares y sus lotes de etiquetas no cambian; los anteriores quedan sin grupo.
 */
export class WarehouseReceiptGroup1791781200000 implements MigrationInterface {
    name = 'WarehouseReceiptGroup1791781200000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD COLUMN "groupId" uuid, ADD COLUMN "groupName" character varying(120)`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD CONSTRAINT "warehouse_receipt_group_check" CHECK (("groupId" IS NULL) = ("groupName" IS NULL))`);
        await queryRunner.query(`CREATE INDEX "warehouse_receipt_group_idx" ON "warehouse_receipt" ("groupId") WHERE "groupId" IS NOT NULL`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "warehouse_receipt_group_idx"`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP CONSTRAINT "warehouse_receipt_group_check"`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP COLUMN "groupName", DROP COLUMN "groupId"`);
    }
}
