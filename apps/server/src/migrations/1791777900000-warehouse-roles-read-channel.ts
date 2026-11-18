import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-107: los roles de bodeguero y despachador creados antes no tenían ReadChannel y no podían entrar al dashboard
 * (la lista de canales del arranque respondía 403).
 *
 * `role.permissions` es un simple-array de TypeORM: texto separado por comas. La lista se calcula en JavaScript, con
 * funciones probadas, para no dejar comas sobrantes (permisos vacíos) ni duplicar el permiso al repetir la migración.
 */
const WAREHOUSE_ROLES = `"code" LIKE 'warehouse-bodeguero-%' OR "code" LIKE 'warehouse-despachador-%'`;
const READ_CHANNEL = 'ReadChannel';

const split = (permissions: string | null) => (permissions ?? '').split(',').map(item => item.trim()).filter(Boolean);

export function withReadChannel(permissions: string | null): string {
    const list = split(permissions);
    return (list.includes(READ_CHANNEL) ? list : [...list, READ_CHANNEL]).join(',');
}

export function withoutReadChannel(permissions: string | null): string {
    return split(permissions).filter(item => item !== READ_CHANNEL).join(',');
}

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
