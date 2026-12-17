import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-214: percha a la que se piensa llevar un ingreso. Los pares entran siempre a recepción; el destino solo prepara
 * el lector al ubicarlos. Los ingresos anteriores quedan sin destino.
 */
export class WarehouseReceiptDestination1791781300000 implements MigrationInterface {
    name = 'WarehouseReceiptDestination1791781300000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD COLUMN "destinationShelfId" integer`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD CONSTRAINT "warehouse_receipt_destination_fk" FOREIGN KEY ("destinationShelfId") REFERENCES "warehouse_shelf"("id") ON DELETE SET NULL`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP CONSTRAINT "warehouse_receipt_destination_fk"`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP COLUMN "destinationShelfId"`);
    }
}
