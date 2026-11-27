import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-146: los documentos del despacho admiten también la guía de envío del transportista. */
export class DispatchShippingGuide1791779400000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_dispatch_document" DROP CONSTRAINT "CHK_warehouse_dispatch_document_kind"`);
        await queryRunner.query(`ALTER TABLE "warehouse_dispatch_document" ADD CONSTRAINT "CHK_warehouse_dispatch_document_kind" CHECK ("kind" IN ('GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "warehouse_dispatch_document" WHERE "kind" = 'GUIA_ENVIO'`);
        await queryRunner.query(`ALTER TABLE "warehouse_dispatch_document" DROP CONSTRAINT "CHK_warehouse_dispatch_document_kind"`);
        await queryRunner.query(`ALTER TABLE "warehouse_dispatch_document" ADD CONSTRAINT "CHK_warehouse_dispatch_document_kind" CHECK ("kind" IN ('GUIA_REMISION', 'FACTURA'))`);
    }
}
