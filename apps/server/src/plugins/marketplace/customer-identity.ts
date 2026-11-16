import { CustomFields, LanguageCode } from '@vendure/core';
import { ecuadorIdError } from '../shared/ecuador-id';

const text = (es: string, en: string) => [{ languageCode: LanguageCode.es, value: es }, { languageCode: LanguageCode.en, value: en }];

/**
 * ECOMM-82:
 * - `Customer.identificacion`: cédula o RUC de Ecuador, opcional para comprar al detal y obligatoria para comprar al por
 *   mayor. El cliente la escribe en el registro o en su cuenta; Vendure la valida también en la API del panel.
 * - `OrderLine.curvaMayorista`: la línea viene de una curva del catálogo Mayorista B2B. Solo la marca el servidor; con
 *   ella se exige la identificación al confirmar el carrito y no al comprar al detal.
 */
export const customerIdentityFields: CustomFields = {
    Customer: [{
        name: 'identificacion', type: 'string', nullable: true, public: true, readonly: false,
        label: text('Cédula o RUC', 'ID or RUC'),
        description: text('Cédula de 10 dígitos o RUC de 13. Obligatoria para comprar al por mayor.', 'Ecuadorian ID (10 digits) or RUC (13). Required for wholesale purchases.'),
        validate: (value: unknown) => ecuadorIdError(value),
    }],
    OrderLine: [{
        name: 'curvaMayorista', type: 'boolean', nullable: false, defaultValue: false, public: false, readonly: true,
        label: text('Curva mayorista', 'Wholesale curve'),
        description: text('Agregada desde el catálogo Mayorista B2B.', 'Added from the B2B wholesale catalog.'),
    }],
};
