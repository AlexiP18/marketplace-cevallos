import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-216: el ingreso ya no lleva una percha de destino; la percha se elige al ubicar cada caja. El destino solo
 * preparaba el lector: quitarlo no cambia stock ni pares.
 */
export class DropWarehouseReceiptDestination1791781400000 implements MigrationInterface {
    name = 'DropWarehouseReceiptDestination1791781400000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP CONSTRAINT "warehouse_receipt_destination_fk"`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP COLUMN "destinationShelfId"`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD COLUMN "destinationShelfId" integer`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD CONSTRAINT "warehouse_receipt_destination_fk" FOREIGN KEY ("destinationShelfId") REFERENCES "warehouse_shelf"("id") ON DELETE SET NULL`);
    }
}
