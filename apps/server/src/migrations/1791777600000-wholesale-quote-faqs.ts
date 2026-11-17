import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-91: Mayorista B2B solo cotiza por WhatsApp y la cédula o el RUC dejan de ser obligatorios para comprar al por
 * mayor. Actualiza las preguntas frecuentes iniciales (ECOMM-85) que lo explicaban, solo si nadie editó su respuesta.
 */
export class WholesaleQuoteFaqs1791777600000 implements MigrationInterface {
    private readonly answers: Array<[question: string, before: string, after: string]> = [
        ['¿Para qué sirve la cédula o el RUC de mi cuenta?',
            'Es opcional para comprar al detal. Para comprar al por mayor (Mayorista B2B) es obligatoria: puedes registrarla en Mi cuenta o al agregar tu primera curva.',
            'Es un dato opcional de tu cuenta: puedes registrarlo o cambiarlo en Mi cuenta. No se necesita para comprar.'],
        ['¿Cómo compro al por mayor?',
            'Cambia a «Mayorista B2B» en el inicio, arma una curva de 6 o 12 pares con las tallas que necesitas y agrégala al carrito. Necesitas tu cédula o RUC. También puedes consultar la curva al taller por WhatsApp.',
            'Cambia a «Mayorista B2B» en el inicio, arma una curva de 6 o 12 pares con las tallas que necesitas y pulsa «Cotizar curva por WhatsApp»: el mensaje lleva la imagen, las tallas y el total. El taller te responde con la cotización. Las compras en la tienda se hacen en «Compra al detal».'],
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
