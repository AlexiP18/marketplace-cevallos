import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-221: cada guardado es una orden de ingreso, identificada por `groupId`. Los ingresos anteriores se agrupan por lo
 * que tienen en común: almacén, persona, tipo y motivo, con no más de 15 segundos entre uno y el siguiente. Los que ya
 * estaban unidos no cambian. No toca pares, stock ni códigos.
 */
export class GroupWarehouseReceiptsByOrder1791781600000 implements MigrationInterface {
    name = 'GroupWarehouseReceiptsByOrder1791781600000';

    async up(queryRunner: QueryRunner): Promise<void> {
        // ECOMM-212 pedía nombre a todo grupo. Ahora una orden puede no tenerlo; un nombre sí necesita su orden.
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP CONSTRAINT "warehouse_receipt_group_check"`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD CONSTRAINT "warehouse_receipt_group_check" CHECK ("groupName" IS NULL OR "groupId" IS NOT NULL)`);
        await queryRunner.query(`
            WITH marked AS (
                SELECT id, "channelId", "actorUserId", kind, reason,
                       CASE WHEN "createdAt" - lag("createdAt") OVER save <= interval '15 seconds' THEN 0 ELSE 1 END AS starts
                  FROM warehouse_receipt WHERE "groupId" IS NULL
                WINDOW save AS (PARTITION BY "channelId", "actorUserId", kind, reason ORDER BY id)
            ), numbered AS (
                SELECT *, sum(starts) OVER (PARTITION BY "channelId", "actorUserId", kind, reason ORDER BY id) AS run FROM marked
            ), orders AS (
                SELECT array_agg(id) AS ids, gen_random_uuid() AS "groupId" FROM numbered GROUP BY "channelId", "actorUserId", kind, reason, run
            )
            UPDATE warehouse_receipt r SET "groupId" = orders."groupId" FROM orders WHERE r.id = ANY(orders.ids)`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        // Solo los ingresos unidos a mano tienen nombre: los demás vuelven a quedar sueltos.
        await queryRunner.query(`UPDATE warehouse_receipt SET "groupId" = NULL WHERE "groupName" IS NULL`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" DROP CONSTRAINT "warehouse_receipt_group_check"`);
        await queryRunner.query(`ALTER TABLE "warehouse_receipt" ADD CONSTRAINT "warehouse_receipt_group_check" CHECK (("groupId" IS NULL) = ("groupName" IS NULL))`);
    }
}
