import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-122: la tienda vende solo en Ecuador.
 *
 * Registra las 24 provincias como `Province` de Vendure, hijas del país EC y con su código ISO 3166-2, y deja Ecuador
 * como único país habilitado (`availableCountries`). Los cantones no tienen entidad en Vendure: los sirve
 * `plugins/marketplace/ecuador-regions.ts`. Los nombres se copian aquí para que la migración no dependa del código.
 * `down()` borra esas provincias y vuelve a habilitar todos los países, como estaban al crear el proyecto.
 */
const PROVINCES: Array<[string, string]> = [
    ['EC-A', 'Azuay'], ['EC-B', 'Bolívar'], ['EC-F', 'Cañar'], ['EC-C', 'Carchi'], ['EC-H', 'Chimborazo'], ['EC-X', 'Cotopaxi'],
    ['EC-O', 'El Oro'], ['EC-E', 'Esmeraldas'], ['EC-W', 'Galápagos'], ['EC-G', 'Guayas'], ['EC-I', 'Imbabura'], ['EC-L', 'Loja'],
    ['EC-R', 'Los Ríos'], ['EC-M', 'Manabí'], ['EC-S', 'Morona Santiago'], ['EC-N', 'Napo'], ['EC-D', 'Orellana'], ['EC-Y', 'Pastaza'],
    ['EC-P', 'Pichincha'], ['EC-SE', 'Santa Elena'], ['EC-SD', 'Santo Domingo de los Tsáchilas'], ['EC-U', 'Sucumbíos'],
    ['EC-T', 'Tungurahua'], ['EC-Z', 'Zamora Chinchipe'],
];

export class EcuadorProvinces1791778400000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        let [country] = await queryRunner.query(`SELECT id FROM "region" WHERE "code" = 'EC' AND "type" = 'country' LIMIT 1`);
        if (!country) {
            [country] = await queryRunner.query(`INSERT INTO "region" ("code", "type", "enabled", "discriminator") VALUES ('EC', 'country', true, 'Country') RETURNING id`);
            await queryRunner.query(`INSERT INTO "region_translation" ("languageCode", "name", "baseId") VALUES ('es', 'Ecuador', $1), ('en', 'Ecuador', $1)`, [country.id]);
        }
        for (const [code, name] of PROVINCES) {
            const [existing] = await queryRunner.query(`SELECT id FROM "region" WHERE "code" = $1 AND "type" = 'province' LIMIT 1`, [code]);
            if (existing) continue;
            const [province] = await queryRunner.query(
                `INSERT INTO "region" ("code", "type", "enabled", "parentId", "discriminator") VALUES ($1, 'province', true, $2, 'Province') RETURNING id`,
                [code, country.id],
            );
            await queryRunner.query(`INSERT INTO "region_translation" ("languageCode", "name", "baseId") VALUES ('es', $1, $2), ('en', $1, $2)`, [name, province.id]);
        }
        await queryRunner.query(`UPDATE "region" SET "enabled" = ("code" = 'EC') WHERE "type" = 'country'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DELETE FROM "region" WHERE "type" = 'province' AND "code" = ANY($1) AND "parentId" = (SELECT id FROM "region" WHERE "code" = 'EC' AND "type" = 'country' LIMIT 1)`,
            [PROVINCES.map(([code]) => code)],
        );
        await queryRunner.query(`UPDATE "region" SET "enabled" = true WHERE "type" = 'country'`);
    }
}
