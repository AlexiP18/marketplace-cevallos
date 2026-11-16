import { CollectionFilter, combineWithAndArg, LanguageCode, randomSuffix } from '@vendure/core';
import { DEFAULT_GENERO, DEFAULT_TIPO, footwearCategoryClause, FOOTWEAR_ESTILOS, FOOTWEAR_GENEROS, FOOTWEAR_TIPOS } from './footwear-categories';

const text = (es: string, en: string) => [{ languageCode: LanguageCode.es, value: es }, { languageCode: LanguageCode.en, value: en }];
const choices = (values: ReadonlyArray<{ value: string; label: string }>) => ({
    component: 'select-form-input',
    options: values.map(option => ({ value: option.value, label: text(option.label, option.label) })),
});

/**
 * Categoría por la clasificación del producto (ECOMM-80): Hombre, Mujer, Niños, Infantil y sus estilos se arman con el
 * Género, Tipo y Estilo que eligió el taller, sin asignar facetas a mano. Vendure vuelve a aplicar los filtros de todas
 * las colecciones cuando cambia un producto o una variante.
 */
export const footwearCategoryFilter = new CollectionFilter({
    code: 'footwear-category-filter',
    description: text('Calzado por género, tipo y estilo del producto', 'Footwear by product gender, type and style'),
    args: {
        generos: {
            type: 'string', list: true, required: false, ui: choices(FOOTWEAR_GENEROS),
            label: text('Géneros', 'Genders'),
            description: text(`Vacío: todos. Un producto sin género cuenta como ${DEFAULT_GENERO}.`, `Empty: all. A product without gender counts as ${DEFAULT_GENERO}.`),
        },
        tipos: {
            type: 'string', list: true, required: false, ui: choices(FOOTWEAR_TIPOS),
            label: text('Tipos', 'Types'),
            description: text(`Vacío: todos. Un producto sin tipo cuenta como ${DEFAULT_TIPO}.`, `Empty: all. A product without type counts as ${DEFAULT_TIPO}.`),
        },
        estilos: {
            type: 'string', list: true, required: false, ui: choices(FOOTWEAR_ESTILOS),
            label: text('Estilos', 'Styles'),
            description: text('Vacío: todos.', 'Empty: all.'),
        },
        combineWithAnd: combineWithAndArg,
    },
    apply: (qb, args) => {
        const { sql, params } = footwearCategoryClause(args, randomSuffix('footwear_category'));
        const clause = `"productVariant"."productId" IN (${sql})`;
        return args.combineWithAnd !== false ? qb.andWhere(clause, params) : qb.orWhere(clause, params);
    },
});
