import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-148: un documento de cada tipo por pedido (guía de remisión, guía de envío y factura). La tabla es de ECOMM-141 y
 * aún no llegó a producción; en desarrollo no había repetidos al crear el índice.
 */
export class DispatchDocumentOnePerKind1791779500000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_warehouse_dispatch_document_order_kind" ON "warehouse_dispatch_document" ("orderId", "kind")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "UQ_warehouse_dispatch_document_order_kind"`);
    }
}
