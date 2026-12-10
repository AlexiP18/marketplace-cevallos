import { MigrationInterface, QueryRunner } from 'typeorm';

/** Códigos del kardex: los de ajuste (ECOMM-202) más ROBO y PERDIDA para la baja de un par (ECOMM-205). */
const PREVIOUS_REASONS = `'DIFERENCIA_CONTEO', 'DETERIORO', 'ERROR_REGISTRO', 'MUESTRA', 'OTRO'`;
const REASONS = `${PREVIOUS_REASONS}, 'ROBO', 'PERDIDA'`;

/**
 * ECOMM-205: perchas con niveles y columnas por nivel, la posición de cada par dentro de su percha, la marca «por
 * reubicar» de un par liberado de un pedido cancelado, el registro de cada impresión de las etiquetas de un ingreso
 * (quién y cuándo) y los códigos de motivo de la baja de un par. Las perchas existentes quedan con un nivel y sin
 * columnas; los pares ya ubicados, sin posición. El número va después de 1791780800000 (ECOMM-203).
 */
export class WarehouseShelfPositions1791780900000 implements MigrationInterface {
    name = 'WarehouseShelfPositions1791780900000';

    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_shelf" ADD COLUMN "levels" integer NOT NULL DEFAULT 1, ADD COLUMN "columnsPerLevel" integer array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "warehouse_shelf" ADD CONSTRAINT "warehouse_shelf_layout_check" CHECK ("levels" BETWEEN 1 AND 20 AND cardinality("columnsPerLevel") IN (0, "levels") AND 0 <= ALL("columnsPerLevel") AND 30 >= ALL("columnsPerLevel"))`);
        await queryRunner.query(`ALTER TABLE "warehouse_pair" ADD COLUMN "shelfLevel" integer, ADD COLUMN "shelfColumn" integer, ADD COLUMN "relocationPendingAt" TIMESTAMP`);
        await queryRunner.query(`ALTER TABLE "warehouse_pair" ADD CONSTRAINT "warehouse_pair_position_check" CHECK (("shelfColumn" IS NULL OR "shelfLevel" IS NOT NULL) AND ("shelfLevel" IS NULL OR "shelfLevel" BETWEEN 1 AND 20) AND ("shelfColumn" IS NULL OR "shelfColumn" BETWEEN 1 AND 30))`);
        await queryRunner.query(`CREATE INDEX "warehouse_pair_relocation_idx" ON "warehouse_pair" ("channelId") WHERE "relocationPendingAt" IS NOT NULL`);
        await queryRunner.query(`CREATE TABLE "label_print" ("id" SERIAL PRIMARY KEY, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "channelId" integer NOT NULL, "batchId" uuid NOT NULL, "actorUserId" integer NOT NULL, "labels" integer NOT NULL CHECK ("labels" > 0))`);
        await queryRunner.query(`CREATE INDEX "label_print_batch_idx" ON "label_print" ("channelId", "batchId")`);
        await queryRunner.query(`ALTER TABLE "warehouse_movement_note" DROP CONSTRAINT "warehouse_movement_note_reason_code_check"`);
        await queryRunner.query(`ALTER TABLE "warehouse_movement_note" ADD CONSTRAINT "warehouse_movement_note_reason_code_check" CHECK ("reasonCode" IS NULL OR "reasonCode" IN (${REASONS}))`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "warehouse_movement_note" DROP CONSTRAINT "warehouse_movement_note_reason_code_check"`);
        await queryRunner.query(`ALTER TABLE "warehouse_movement_note" ADD CONSTRAINT "warehouse_movement_note_reason_code_check" CHECK ("reasonCode" IS NULL OR "reasonCode" IN (${PREVIOUS_REASONS})) NOT VALID`);
        await queryRunner.query(`DROP TABLE "label_print"`);
        await queryRunner.query(`DROP INDEX "warehouse_pair_relocation_idx"`);
        await queryRunner.query(`ALTER TABLE "warehouse_pair" DROP CONSTRAINT "warehouse_pair_position_check", DROP COLUMN "relocationPendingAt", DROP COLUMN "shelfColumn", DROP COLUMN "shelfLevel"`);
        await queryRunner.query(`ALTER TABLE "warehouse_shelf" DROP CONSTRAINT "warehouse_shelf_layout_check", DROP COLUMN "columnsPerLevel", DROP COLUMN "levels"`);
    }
}
