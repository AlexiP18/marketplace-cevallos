import { MigrationInterface, QueryRunner } from 'typeorm';

/** Preguntas iniciales: describen cómo funciona hoy la plataforma. El superadministrador las edita después. */
const FAQS: Array<[audience: 'BUYER' | 'SELLER', category: string, question: string, answer: string]> = [
    ['BUYER', 'Cuenta', '¿Necesito una cuenta para comprar?', 'Sí. Para comprar debes registrarte con tu correo y tu celular de Ecuador, y confirmar la cuenta desde el correo que te enviamos. El catálogo se puede ver sin cuenta.'],
    ['BUYER', 'Cuenta', '¿Para qué sirve la cédula o el RUC de mi cuenta?', 'Es opcional para comprar al detal. Para comprar al por mayor (Mayorista B2B) es obligatoria: puedes registrarla en Mi cuenta o al agregar tu primera curva.'],
    ['BUYER', 'Tallas', '¿Cómo elijo mi talla?', 'Cada taller publica una tabla con el largo del pie que calza cada número. En la ficha del producto usa «Medir mi pie»: mide tu pie del talón al dedo más largo y te sugerimos el número.'],
    ['BUYER', 'Pagos', '¿Cómo pago mi pedido?', 'Al confirmar el carrito reservamos tu calzado y pagas a cada taller su parte: con PayPal (se confirma al instante), con billetera digital DeUna o Peigo (QR o enlace de pago) o por transferencia. Con billetera o transferencia adjunta el comprobante.'],
    ['BUYER', 'Pagos', '¿Cuánto tiempo tengo para pagar?', 'Tu calzado queda reservado durante el tiempo que muestra el contador del pedido. Si no pagas antes de que termine, la reserva se libera y debes iniciar un carrito nuevo.'],
    ['BUYER', 'Pagos', '¿Cuándo se confirma mi pago?', 'Con PayPal, al instante. Con billetera digital o transferencia, cuando el taller revisa y aprueba tu comprobante. El estado aparece en Mis pedidos.'],
    ['BUYER', 'Mayorista', '¿Cómo compro al por mayor?', 'Cambia a «Mayorista B2B» en el inicio, arma una curva de 6 o 12 pares con las tallas que necesitas y agrégala al carrito. Necesitas tu cédula o RUC. También puedes consultar la curva al taller por WhatsApp.'],
    ['BUYER', 'Pedidos', '¿Dónde veo mis pedidos y su estado?', 'En Mis pedidos ves cada pedido con el estado del pago y del despacho de cada taller.'],
    ['BUYER', 'Envíos', '¿Cuánto cuesta el envío?', 'Al finalizar la compra ves los métodos de envío disponibles y su costo según tu dirección.'],
    ['BUYER', 'Reseñas', '¿Quién puede opinar sobre un producto o un taller?', 'Solo quienes compraron el producto o en el taller. Puedes editar o eliminar tu opinión desde la ficha del producto o la página del taller.'],
    ['SELLER', 'Registro', '¿Cómo registro mi taller?', 'Desde «Vende con nosotros» en la tienda completa el formulario con tu RUC y tus datos de cobro. El superadministrador revisa la solicitud y, al aprobarla, recibes acceso al dashboard de tu almacén.'],
    ['SELLER', 'Cobros', '¿Cómo configuro mis formas de cobro?', 'En Multivendedor → Cobros conecta tu PayPal Business y configura tus billeteras digitales (QR, enlace de pago o ambos). Tus cuentas para transferencias están en Multivendedor → Mi almacén.'],
    ['SELLER', 'Cobros', '¿Cómo apruebo el comprobante de un comprador?', 'En Bodega → Pagos y despacho revisa el comprobante y apruébalo o recházalo. El QR y el enlace de pago no confirman el pago por sí solos.'],
    ['SELLER', 'Catálogo', '¿Cómo publico mi tabla de tallas?', 'En Multivendedor → Tabla de tallas indica el largo del pie que calza cada número con tu horma. Si no la publicas, la tienda usa la tabla de referencia.'],
    ['SELLER', 'Etiquetas', '¿Cómo diseño e imprimo etiquetas?', 'En Etiquetas → Diseñar e imprimir elige una plantilla o crea una, coloca los datos del producto (código, talla, color) y genera el PDF para imprimir.'],
    ['SELLER', 'Equipo', '¿Cómo doy acceso a mi personal?', 'En Multivendedor → Usuarios del almacén crea cuentas con el rol de bodega, administración o despacho; cada rol ve solo lo que necesita.'],
    ['SELLER', 'Reseñas', '¿Puedo responder las reseñas?', 'Sí. En Multivendedor → Reseñas puedes responder en público u ocultar una reseña que incumpla las normas, indicando el motivo.'],
    ['SELLER', 'Tienda', '¿Cómo personalizo la página de mi taller?', 'En Multivendedor → Página en la tienda eliges los colores, la imagen de fondo y los datos de contacto que se muestran.'],
];

/** ECOMM-85: preguntas frecuentes y contactos de soporte técnico. */
export class SupportCenter1791777500000 implements MigrationInterface {
    async up(runner: QueryRunner) {
        await runner.query(`CREATE TABLE "support_faq" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "audience" character varying(10) NOT NULL,
            "category" character varying(60) NOT NULL DEFAULT 'General',
            "question" character varying(200) NOT NULL,
            "answer" text NOT NULL,
            "position" integer NOT NULL DEFAULT 0,
            "published" boolean NOT NULL DEFAULT true,
            CONSTRAINT "PK_support_faq" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_support_faq_audience" CHECK ("audience" IN ('BUYER', 'SELLER'))
        )`);
        await runner.query(`CREATE INDEX "IDX_support_faq_audience_position" ON "support_faq" ("audience", "published", "position")`);
        await runner.query(`CREATE TABLE "support_contact" (
            "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
            "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
            "id" SERIAL NOT NULL,
            "email" character varying(120),
            "phone" character varying(20),
            "whatsapp" character varying(20),
            "hours" character varying(200),
            CONSTRAINT "PK_support_contact" PRIMARY KEY ("id"),
            CONSTRAINT "CHK_support_contact_single" CHECK ("id" = 1)
        )`);
        const positions = { BUYER: 0, SELLER: 0 };
        for (const [audience, category, question, answer] of FAQS) {
            positions[audience] += 10;
            await runner.query(`INSERT INTO "support_faq" ("audience", "category", "question", "answer", "position") VALUES ($1, $2, $3, $4, $5)`,
                [audience, category, question, answer, positions[audience]]);
        }
    }

    async down(runner: QueryRunner) {
        await runner.query(`DROP TABLE "support_contact"`);
        await runner.query(`DROP TABLE "support_faq"`);
    }
}
