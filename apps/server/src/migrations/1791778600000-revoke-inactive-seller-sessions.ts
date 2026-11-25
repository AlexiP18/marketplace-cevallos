import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Auditoría S1: desde ahora un taller pendiente, rechazado o suspendido no inicia sesión en el dashboard. Esta migración
 * cierra las sesiones que esos usuarios (dueños y personal) ya tenían abiertas, salvo que también pertenezcan a un taller
 * activo. No borra cuentas ni datos; `down()` no puede reabrir sesiones.
 */
export class RevokeInactiveSellerSessions1791778600000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            WITH members AS (
                SELECT a."userId", sp.status FROM seller_profile sp JOIN administrator a ON a.id = sp."administratorId"
                UNION ALL
                SELECT a."userId", sp.status FROM warehouse_user wu
                  JOIN administrator a ON a.id = wu."administratorId" JOIN seller_profile sp ON sp.id = wu."sellerProfileId"
            )
            DELETE FROM "session" WHERE "userId" IN (
                SELECT "userId" FROM members GROUP BY "userId" HAVING bool_and(status <> 'ACTIVE')
            )`);
    }

    public async down(): Promise<void> {
        // Las sesiones cerradas no se pueden reabrir.
    }
}
