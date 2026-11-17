import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ECOMM-80: las categorías sembradas (Calzado, Hombre, Mujer, Niños, Infantil y sus estilos) filtraban por las facetas
 * «Tipo de Calzado» y «Tipo de Estilo», que ningún producto tiene. Pasan a `footwear-category-filter`, que usa el
 * Género, Tipo y Estilo que el taller elige en la ficha. Solo se cambian las colecciones que aún usan facetas; el
 * servidor recalcula su contenido al arrancar (FootwearCategorySyncService).
 */
type Rule = { generos: string[]; tipos: string[]; estilos: string[]; tipo?: string; estilo?: string };

const ADULT = ['Adulto', 'Teen'];
const man = (estilos: string[] = [], estilo?: string): Rule => ({ generos: ['Hombre', 'Unisex'], tipos: ADULT, estilos, tipo: 'hombre', estilo });
const woman = (estilos: string[] = [], estilo?: string): Rule => ({ generos: ['Mujer', 'Unisex'], tipos: ADULT, estilos, tipo: 'mujer', estilo });
const kid = (estilos: string[] = [], estilo?: string): Rule => ({ generos: [], tipos: ['Nino'], estilos, tipo: 'nino', estilo });
const baby = (estilos: string[] = [], estilo?: string): Rule => ({ generos: [], tipos: ['Infantil'], estilos, tipo: 'infantil', estilo });

/** Reglas por slug. `tipo` y `estilo` son los códigos de las facetas antiguas, para deshacer la migración. */
const SEEDED_CATEGORY_RULES: Record<string, Rule> = {
    calzado: { generos: [], tipos: [], estilos: [] },
    'calzado-hombre': man(),
    'hombre-zapatillas': man(['Zapatillas'], 'zapatillas'),
    'hombre-casual': man(['Casual'], 'casual'),
    'hombre-urbano': man(['Urbano'], 'urbano'),
    'hombre-botas': man(['Botas', 'Botas_Botines'], 'botas'),
    'hombre-sandalias': man(['Sandalias'], 'sandalias'),
    'calzado-mujer': woman(),
    'mujer-zapatillas': woman(['Zapatillas'], 'zapatillas'),
    'mujer-casual': woman(['Casual'], 'casual'),
    'mujer-tacones': woman(['Tacones'], 'tacones'),
    'mujer-flats': woman(['Flats'], 'flats'),
    'mujer-botas-botines': woman(['Botas_Botines', 'Botas'], 'botines'),
    'calzado-ninos': kid(),
    'ninos-escolares': kid(['Escolares'], 'escolares'),
    'ninos-zapatillas': kid(['Zapatillas'], 'zapatillas'),
    'ninos-casual': kid(['Casual'], 'casual'),
    'ninos-urbano': kid(['Urbano'], 'urbano'),
    'calzado-infantil': baby(),
    'infantil-bebes': baby(['Bebes'], 'bebes'),
    'infantil-primeros-pasos': baby(['Primeros_Pasos'], 'primeros-pasos'),
    'infantil-escolares': baby(['Escolares'], 'escolares'),
};

const filterArg = (name: string, value: unknown) => ({ name, value: typeof value === 'string' ? value : JSON.stringify(value) });

function categoryFilters(rule: Rule) {
    return JSON.stringify([{
        code: 'footwear-category-filter',
        args: [filterArg('generos', rule.generos), filterArg('tipos', rule.tipos), filterArg('estilos', rule.estilos), filterArg('combineWithAnd', 'true')],
    }]);
}

const collectionsWithSlug = `id IN (SELECT "baseId" FROM collection_translation WHERE slug = $2)`;

export class FootwearCategories1791777300000 implements MigrationInterface {
    async up(runner: QueryRunner) {
        for (const [slug, rule] of Object.entries(SEEDED_CATEGORY_RULES)) {
            await runner.query(`UPDATE collection SET filters = $1 WHERE ${collectionsWithSlug}
                AND filters LIKE '%"facet-value-filter"%' AND filters NOT LIKE '%"footwear-category-filter"%'`, [categoryFilters(rule), slug]);
        }
    }

    async down(runner: QueryRunner) {
        const facetValue = async (facet: string, code: string) => {
            const rows: Array<{ id: number }> = await runner.query(`SELECT fv.id FROM facet_value fv JOIN facet f ON f.id = fv."facetId"
                WHERE f.code = $1 AND fv.code = $2 AND fv."deletedAt" IS NULL ORDER BY fv.id LIMIT 1`, [facet, code]);
            return rows[0] ? String(rows[0].id) : null;
        };
        for (const [slug, rule] of Object.entries(SEEDED_CATEGORY_RULES)) {
            const codes = rule.tipo ? [['tipo-calzado', rule.tipo], ...(rule.estilo ? [['tipo-estilo', rule.estilo]] : [])] : ['hombre', 'mujer', 'nino', 'infantil'].map(code => ['tipo-calzado', code]);
            const ids = (await Promise.all(codes.map(([facet, code]) => facetValue(facet, code)))).filter((id): id is string => Boolean(id));
            if (ids.length !== codes.length) continue;
            const filters = JSON.stringify([{ code: 'facet-value-filter', args: [filterArg('facetValueIds', ids), filterArg('containsAny', rule.tipo ? 'false' : 'true')] }]);
            await runner.query(`UPDATE collection SET filters = $1 WHERE ${collectionsWithSlug} AND filters LIKE '%"footwear-category-filter"%'`, [filters, slug]);
        }
    }
}
