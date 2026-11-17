import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-93: en Mayorista B2B no se publican precios (se negocian con cada taller) y cotizar por WhatsApp exige la cédula
 * o el RUC en la cuenta. Actualiza las respuestas que dejó ECOMM-91, solo si nadie las editó.
 */
export class WholesaleQuoteIdentificationFaqs1791777700000 implements MigrationInterface {
    private readonly answers: Array<[question: string, before: string, after: string]> = [
        ['¿Para qué sirve la cédula o el RUC de mi cuenta?',
            'Es un dato opcional de tu cuenta: puedes registrarlo o cambiarlo en Mi cuenta. No se necesita para comprar.',
            'Es opcional para comprar al detal y necesaria para cotizar al por mayor (Mayorista B2B). Puedes registrarla o cambiarla en Mi cuenta, o al pedir tu primera cotización.'],
        ['¿Cómo compro al por mayor?',
            'Cambia a «Mayorista B2B» en el inicio, arma una curva de 6 o 12 pares con las tallas que necesitas y pulsa «Cotizar curva por WhatsApp»: el mensaje lleva la imagen, las tallas y el total. El taller te responde con la cotización. Las compras en la tienda se hacen en «Compra al detal».',
            'Cambia a «Mayorista B2B» en el inicio y arma una curva de 6 o 12 pares. Allí no se muestran precios: pulsa «Cotizar curva por WhatsApp» y el taller te da su precio mayorista por contacto directo. Para cotizar necesitas iniciar sesión y tener tu cédula o RUC en tu cuenta. Las compras en la tienda se hacen en «Compra al detal».'],
    ];

    async up(runner: QueryRunner) {
        for (const [question, before, after] of this.answers) {
            await runner.query(`UPDATE "support_faq" SET "answer" = $3, "updatedAt" = now() WHERE "audience" = 'BUYER' AND "question" = $1 AND "answer" = $2`, [question, before, after]);
        }
    }

    async down(runner: QueryRunner) {
        for (const [question, before, after] of this.answers) {
            await runner.query(`UPDATE "support_faq" SET "answer" = $2, "updatedAt" = now() WHERE "audience" = 'BUYER' AND "question" = $1 AND "answer" = $3`, [question, before, after]);
        }
    }
}
