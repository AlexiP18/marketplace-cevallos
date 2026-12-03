import { MigrationInterface, QueryRunner } from 'typeorm';

/** ECOMM-141: guías de remisión y facturas electrónicas del despacho de cada pedido de taller. */
export class WarehouseDispatchDocuments1791779200000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "warehouse_dispatch_document" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "channelId" integer NOT NULL,
            "orderId" integer NOT NULL,
            "kind" character varying(20) NOT NULL,
            "fileName" character varying(160) NOT NULL,
            "mimeType" character varying(60) NOT NULL,
            "size" integer NOT NULL,
            "uploadedBy" character varying(40) NOT NULL DEFAULT '',
            "data" text NOT NULL,
            CONSTRAINT "PK_warehouse_dispatch_document" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_warehouse_dispatch_document_kind" CHECK ("kind" IN ('GUIA_REMISION', 'FACTURA')),
            CONSTRAINT "FK_warehouse_dispatch_document_channel" FOREIGN KEY ("channelId") REFERENCES "channel"("id") ON DELETE CASCADE,
            CONSTRAINT "FK_warehouse_dispatch_document_order" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE CASCADE
        )`);
        await queryRunner.query(`CREATE INDEX "IDX_warehouse_dispatch_document_order" ON "warehouse_dispatch_document" ("channelId", "orderId")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "warehouse_dispatch_document"`);
    }
}
