import type { EmailGenerator } from '@vendure/email-plugin';
import Handlebars from 'handlebars';
import { prepareRgeTemplate } from './email-format';

/**
 * Genera los correos a partir del HTML final exportado de RGE Studio (ECOMM-87). A diferencia del generador por
 * defecto no pasa por MJML: el HTML ya viene compilado para clientes de correo.
 */
export class RgeEmailGenerator implements EmailGenerator {
    private readonly handlebars = Handlebars.create();
    private readonly templates = new Map<string, Handlebars.TemplateDelegate>();

    generate(from: string, subject: string, body: string, templateVars: Record<string, unknown>): { from: string; subject: string; body: string } {
        return {
            from: this.compile(from, false)(templateVars),
            subject: this.compile(subject, false)(templateVars),
            body: this.compile(body, true)(templateVars),
        };
    }

    /** El cuerpo escapa los valores como HTML; el remitente y el asunto son texto plano. */
    private compile(source: string, html: boolean) {
        const key = `${html ? 'html' : 'text'}:${source}`;
        let template = this.templates.get(key);
        if (!template) {
            template = html ? this.handlebars.compile(prepareRgeTemplate(source)) : this.handlebars.compile(source, { noEscape: true });
            this.templates.set(key, template);
        }
        return template;
    }
}
