import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-109: se quita la propiedad «Horma» del producto.
 *
 * El índice del catálogo (`footwear_attributes_for`, de FootwearCatalogIndex1791776600000) se redefine con el mismo
 * cuerpo menos la línea de la horma; el trigger del producto deja de vigilar la columna; se borra la clave `horma` del
 * índice y se elimina la columna. `down()` restaura la columna (sin los datos), la función original y el trigger.
 */
const WITHOUT_HORMA = `CREATE OR REPLACE FUNCTION footwear_attributes_for(variant_id integer) RETURNS jsonb LANGUAGE sql STABLE AS $$
            WITH chosen AS (
                SELECT g.code AS kind, coalesce(t.name,o.code) AS name, o."customFieldsColores" AS colours
                FROM product_variant_options_product_option link
                JOIN product_option o ON o.id=link."productOptionId"
                JOIN product_option_group g ON g.id=o."groupId"
                LEFT JOIN product_option_translation t ON t."baseId"=o.id
                WHERE link."productVariantId"=variant_id AND o."deletedAt" IS NULL AND g."deletedAt" IS NULL
            ), attribute_values AS (
                SELECT 'talla' AS key, footwear_normalize(regexp_replace(name,'^(size|talla)[ -]*','','i')) AS value FROM chosen WHERE kind ~ '^(calzado-talla($|-)|talla$|size$|shoe-size$)'
                UNION SELECT 'capellada', footwear_normalize(name) FROM chosen WHERE kind ~ '^(calzado-capellada($|-)|capellada$)'
                UNION SELECT 'suela', footwear_normalize(name) FROM chosen WHERE kind ~ '^(calzado-suela($|-)|suela$)'
                UNION SELECT 'color', footwear_normalize(name) FROM chosen WHERE kind ~ '^(calzado-color($|-)|color$|colour$)'
                UNION SELECT 'color', footwear_normalize(c->>'nombre') FROM chosen, jsonb_array_elements(CASE WHEN jsonb_typeof(colours)='array' THEN colours ELSE '[]' END) c WHERE kind ~ '^(calzado-color($|-)|color$|colour$)'
                UNION SELECT 'color', footwear_normalize(c->>'codigo') FROM chosen, jsonb_array_elements(CASE WHEN jsonb_typeof(colours)='array' THEN colours ELSE '[]' END) c WHERE kind ~ '^(calzado-color($|-)|color$|colour$)'
                UNION SELECT 'color', footwear_normalize(c->>'nombre') FROM product_variant v, jsonb_array_elements(CASE WHEN jsonb_typeof(v."customFieldsColores")='array' THEN v."customFieldsColores" ELSE '[]' END) c WHERE v.id=variant_id
                UNION SELECT 'color', footwear_normalize(c->>'codigo') FROM product_variant v, jsonb_array_elements(CASE WHEN jsonb_typeof(v."customFieldsColores")='array' THEN v."customFieldsColores" ELSE '[]' END) c WHERE v.id=variant_id
                UNION SELECT 'capellada', footwear_normalize(p."customFieldsCapellada"::jsonb->>0) FROM product_variant v JOIN product p ON p.id=v."productId" WHERE v.id=variant_id AND jsonb_array_length(coalesce(nullif(p."customFieldsCapellada",''),'[]')::jsonb)=1 AND NOT EXISTS(SELECT 1 FROM chosen WHERE kind ~ '^(calzado-capellada($|-)|capellada$)')
                UNION SELECT 'suela', footwear_normalize(p."customFieldsSuela"::jsonb->>0) FROM product_variant v JOIN product p ON p.id=v."productId" WHERE v.id=variant_id AND jsonb_array_length(coalesce(nullif(p."customFieldsSuela",''),'[]')::jsonb)=1 AND NOT EXISTS(SELECT 1 FROM chosen WHERE kind ~ '^(calzado-suela($|-)|suela$)')
            ), grouped AS (SELECT key,jsonb_agg(DISTINCT value) AS items FROM attribute_values WHERE value<>'' GROUP BY key)
            SELECT coalesce(jsonb_object_agg(key,items),'{}') FROM grouped
        $$`;

const WITH_HORMA = `CREATE OR REPLACE FUNCTION footwear_attributes_for(variant_id integer) RETURNS jsonb LANGUAGE sql STABLE AS $$
            WITH chosen AS (
                SELECT g.code AS kind, coalesce(t.name,o.code) AS name, o."customFieldsColores" AS colours
                FROM product_variant_options_product_option link
                JOIN product_option o ON o.id=link."productOptionId"
                JOIN product_option_group g ON g.id=o."groupId"
                LEFT JOIN product_option_translation t ON t."baseId"=o.id
                WHERE link."productVariantId"=variant_id AND o."deletedAt" IS NULL AND g."deletedAt" IS NULL
            ), attribute_values AS (
                SELECT 'talla' AS key, footwear_normalize(regexp_replace(name,'^(size|talla)[ -]*','','i')) AS value FROM chosen WHERE kind ~ '^(calzado-talla($|-)|talla$|size$|shoe-size$)'
                UNION SELECT 'capellada', footwear_normalize(name) FROM chosen WHERE kind ~ '^(calzado-capellada($|-)|capellada$)'
                UNION SELECT 'suela', footwear_normalize(name) FROM chosen WHERE kind ~ '^(calzado-suela($|-)|suela$)'
                UNION SELECT 'color', footwear_normalize(name) FROM chosen WHERE kind ~ '^(calzado-color($|-)|color$|colour$)'
                UNION SELECT 'color', footwear_normalize(c->>'nombre') FROM chosen, jsonb_array_elements(CASE WHEN jsonb_typeof(colours)='array' THEN colours ELSE '[]' END) c WHERE kind ~ '^(calzado-color($|-)|color$|colour$)'
                UNION SELECT 'color', footwear_normalize(c->>'codigo') FROM chosen, jsonb_array_elements(CASE WHEN jsonb_typeof(colours)='array' THEN colours ELSE '[]' END) c WHERE kind ~ '^(calzado-color($|-)|color$|colour$)'
                UNION SELECT 'color', footwear_normalize(c->>'nombre') FROM product_variant v, jsonb_array_elements(CASE WHEN jsonb_typeof(v."customFieldsColores")='array' THEN v."customFieldsColores" ELSE '[]' END) c WHERE v.id=variant_id
                UNION SELECT 'color', footwear_normalize(c->>'codigo') FROM product_variant v, jsonb_array_elements(CASE WHEN jsonb_typeof(v."customFieldsColores")='array' THEN v."customFieldsColores" ELSE '[]' END) c WHERE v.id=variant_id
                UNION SELECT 'horma', footwear_normalize(p."customFieldsHorma") FROM product_variant v JOIN product p ON p.id=v."productId" WHERE v.id=variant_id
                UNION SELECT 'capellada', footwear_normalize(p."customFieldsCapellada"::jsonb->>0) FROM product_variant v JOIN product p ON p.id=v."productId" WHERE v.id=variant_id AND jsonb_array_length(coalesce(nullif(p."customFieldsCapellada",''),'[]')::jsonb)=1 AND NOT EXISTS(SELECT 1 FROM chosen WHERE kind ~ '^(calzado-capellada($|-)|capellada$)')
                UNION SELECT 'suela', footwear_normalize(p."customFieldsSuela"::jsonb->>0) FROM product_variant v JOIN product p ON p.id=v."productId" WHERE v.id=variant_id AND jsonb_array_length(coalesce(nullif(p."customFieldsSuela",''),'[]')::jsonb)=1 AND NOT EXISTS(SELECT 1 FROM chosen WHERE kind ~ '^(calzado-suela($|-)|suela$)')
            ), grouped AS (SELECT key,jsonb_agg(DISTINCT value) AS items FROM attribute_values WHERE value<>'' GROUP BY key)
            SELECT coalesce(jsonb_object_agg(key,items),'{}') FROM grouped
        $$`;

export class RemoveProductHorma1791778000000 implements MigrationInterface {
    async up(runner: QueryRunner): Promise<void> {
        await runner.query(WITHOUT_HORMA);
        await runner.query(`DROP TRIGGER IF EXISTS footwear_product_attributes ON product`);
        await runner.query(`CREATE TRIGGER footwear_product_attributes AFTER UPDATE OF "customFieldsCapellada","customFieldsSuela" ON product FOR EACH ROW EXECUTE FUNCTION footwear_source_changed()`);
        await runner.query(`UPDATE footwear_catalog_attribute SET attributes = attributes - 'horma' WHERE attributes ? 'horma'`);
        await runner.query(`ALTER TABLE product DROP COLUMN IF EXISTS "customFieldsHorma"`);
    }

    async down(runner: QueryRunner): Promise<void> {
        await runner.query(`ALTER TABLE product ADD COLUMN IF NOT EXISTS "customFieldsHorma" varchar(255)`);
        await runner.query(WITH_HORMA);
        await runner.query(`DROP TRIGGER IF EXISTS footwear_product_attributes ON product`);
        await runner.query(`CREATE TRIGGER footwear_product_attributes AFTER UPDATE OF "customFieldsHorma","customFieldsCapellada","customFieldsSuela" ON product FOR EACH ROW EXECUTE FUNCTION footwear_source_changed()`);
    }
}
