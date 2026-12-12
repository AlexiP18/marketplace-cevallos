import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-208: fecha de la primera impresión de cada código, para que «Generar etiquetas» distinga las cajas de Bodega
 * sin imprimir de las ya impresas. Los códigos anteriores toman la fecha de la primera impresión registrada de su lote
 * (label_print, ECOMM-205). Los de un PDF de Etiquetas que no es un ingreso de Bodega se dan por impresos al terminar
 * su PDF (ready). El resto queda sin imprimir. El número va después de 1791781000000 (ECOMM-207).
 */
export class LabelCodePrintedAt1791781100000 implements MigrationInterface {
    name = 'LabelCodePrintedAt1791781100000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "label_code" ADD COLUMN "printedAt" TIMESTAMP`);
        await queryRunner.query(`UPDATE "label_code" c SET "printedAt" = p.first
            FROM (SELECT "batchId", "channelId", min("createdAt") AS first FROM "label_print" GROUP BY 1, 2) p
            WHERE p."batchId" = c."batchId" AND p."channelId" = c."channelId"`);
        await queryRunner.query(`UPDATE "label_code" c SET "printedAt" = c."createdAt"
            WHERE c."printedAt" IS NULL AND c."ready" = true
              AND NOT EXISTS (SELECT 1 FROM "warehouse_receipt" r WHERE r."labelBatchId" = c."batchId")`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "label_code" DROP COLUMN "printedAt"`);
    }
}
