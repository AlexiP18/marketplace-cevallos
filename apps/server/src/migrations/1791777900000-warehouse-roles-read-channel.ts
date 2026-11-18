import { MigrationInterface, QueryRunner } from 'typeorm';

import { withoutReadChannel, withReadChannel } from '../plugins/multivendor/warehouse-role-permissions';

/**
 * ECOMM-107: los roles de bodeguero y despachador creados antes no tenían ReadChannel y no podían entrar al dashboard
 * (la lista de canales del arranque respondía 403).
 *
 * La lista se calcula con `withReadChannel`/`withoutReadChannel` (sin comas sobrantes ni duplicados). Este archivo solo
 * debe exportar la clase: TypeORM trata cada exportación como una migración.
 */
const WAREHOUSE_ROLES = `"code" LIKE 'warehouse-bodeguero-%' OR "code" LIKE 'warehouse-despachador-%'`;

async function rewrite(queryRunner: QueryRunner, change: (permissions: string | null) => string) {
    const roles: Array<{ id: number; permissions: string | null }> = await queryRunner.query(`SELECT "id", "permissions" FROM "role" WHERE ${WAREHOUSE_ROLES}`);
    for (const role of roles) {
        const next = change(role.permissions);
        if (next !== role.permissions) await queryRunner.query(`UPDATE "role" SET "permissions" = $1 WHERE "id" = $2`, [next, role.id]);
    }
}

export class WarehouseRolesReadChannel1791777900000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await rewrite(queryRunner, withReadChannel);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await rewrite(queryRunner, withoutReadChannel);
    }
}
