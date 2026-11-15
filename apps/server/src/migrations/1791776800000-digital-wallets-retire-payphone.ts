import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-60: QR de billeteras digitales por taller y retirada de PayPhone.
 * - Añade seller_profile.digitalWallets (JSON, por defecto lista vacía).
 * - Elimina las modalidades payphone y deuna del JSON de modalidades; aceptar billetera se deduce de tener QR.
 * - Deshabilita los métodos de pago basados en el controlador de PayPhone (sin borrarlos: el historial
 *   de pagos conserva su método y la operación es reversible volviendo a habilitarlo).
 */
export class DigitalWalletsRetirePayphone1791776800000 implements MigrationInterface {
    async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "seller_profile" ADD "digitalWallets" text NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`UPDATE "seller_profile" SET "paymentModalities" = (("paymentModalities"::jsonb) - 'payphone' - 'deuna')::text`);
        await queryRunner.query(`ALTER TABLE "seller_profile" ALTER COLUMN "paymentModalities" SET DEFAULT '{"paypal":false,"transferenciaBancaria":true,"pagoEnLocal":false}'`);
        await queryRunner.query(`UPDATE "payment_method" SET "enabled" = false WHERE ("handler"::jsonb ->> 'code') = 'payphone-payment-handler'`);
    }

    async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "payment_method" SET "enabled" = true WHERE ("handler"::jsonb ->> 'code') = 'payphone-payment-handler'`);
        await queryRunner.query(`ALTER TABLE "seller_profile" ALTER COLUMN "paymentModalities" SET DEFAULT '{"payphone":false,"deuna":false,"paypal":false,"transferenciaBancaria":true,"pagoEnLocal":false}'`);
        await queryRunner.query(`UPDATE "seller_profile" SET "paymentModalities" = (("paymentModalities"::jsonb) || jsonb_build_object('payphone', false, 'deuna', jsonb_array_length("digitalWallets"::jsonb) > 0))::text`);
        await queryRunner.query(`ALTER TABLE "seller_profile" DROP COLUMN "digitalWallets"`);
    }
}
