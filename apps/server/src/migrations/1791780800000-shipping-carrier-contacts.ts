import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-203: celular y WhatsApp de cada transportista, aparte del teléfono fijo. Un teléfono guardado que ya es un
 * celular de Ecuador (10 dígitos que empiezan con 09, o +593 9…) pasa a «celular» con su formato; los demás quedan como estaban.
 * El número 1791780800000 va después de las migraciones de Bodega (ECOMM-200 a ECOMM-202).
 */
export class ShippingCarrierContacts1791780800000 implements MigrationInterface {
    name = 'ShippingCarrierContacts1791780800000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "shipping_carrier" ADD "mobilePhone" character varying(20) NOT NULL DEFAULT '', ADD "whatsapp" character varying(20) NOT NULL DEFAULT ''`);
        // Dígitos del teléfono; el código de país (+593 9…) se cambia por el 0 del celular nacional.
        const digits = `regexp_replace(regexp_replace("phone", '\\D', '', 'g'), '^5939', '09')`;
        await queryRunner.query(`
            UPDATE "shipping_carrier"
               SET "mobilePhone" = regexp_replace(${digits}, '^(\\d{3})(\\d{3})(\\d{4})$', '\\1 \\2 \\3'),
                   "phone" = ''
             WHERE "phone" ~ '^\\+?[0-9 ().-]+$' AND ${digits} ~ '^09\\d{8}$'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "shipping_carrier" SET "phone" = "mobilePhone" WHERE "phone" = '' AND "mobilePhone" <> ''`);
        await queryRunner.query(`ALTER TABLE "shipping_carrier" DROP COLUMN "whatsapp", DROP COLUMN "mobilePhone"`);
    }
}
