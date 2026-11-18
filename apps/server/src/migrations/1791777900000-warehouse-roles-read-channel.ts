import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-107: los roles de bodeguero y despachador creados antes no tenían ReadChannel y no podían entrar al dashboard
 * (la lista de canales del arranque respondía 403). `role.permissions` es un simple-array: texto separado por comas.
 */
const WAREHOUSE_ROLES = `("code" LIKE 'warehouse-bodeguero-%' OR "code" LIKE 'warehouse-despachador-%')`;

export class WarehouseRolesReadChannel1791777900000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "role" SET "permissions" = "permissions" || ',ReadChannel'
            WHERE ${WAREHOUSE_ROLES} AND (',' || "permissions" || ',') NOT LIKE '%,ReadChannel,%'`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "role" SET "permissions" = trim(both ',' from replace(',' || "permissions" || ',', ',ReadChannel,', ','))
            WHERE ${WAREHOUSE_ROLES}`);
    }
}
