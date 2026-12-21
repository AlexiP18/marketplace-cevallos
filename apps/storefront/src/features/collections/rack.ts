/**
 * Percha del encabezado de una categoría (ECOMM-245): qué zapato representa a cada estilo y cómo se parte el título.
 * Módulo puro, sin importaciones, para probarlo sin Next ni Vendure.
 */

export interface RackModel {id: string; name: string; image: string | null; collectionIds: readonly string[]}

export interface RackGroup {id: string; label: string}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

/**
 * Si el nombre de un modelo dice su estilo: «Bota Trekking» en «Botas», «Zapatilla Aero» en «Zapatillas». Compara la
 * raíz de cada palabra, sin tildes ni plural.
 */
export function namesStyle(label: string, name: string): boolean {
    const model = plain(name);
    return plain(label).split(/[^\p{L}]+/u).map(word => word.replace(/(?:es|as|os|a|o|s)$/, '')).some(root => root.length >= 3 && model.includes(root));
}

/**
 * Un modelo por grupo, sin repetir mientras se pueda: el calzado unisex está en varias categorías y el mismo zapato no
 * debe aparecer dos veces en la línea. Elige primero el grupo con menos opciones; en cada uno prefiere un modelo que
 * diga su estilo en el nombre y cuya foto se pudo medir. `null` si ningún modelo del grupo tiene una foto que cargue.
 */
export function pickModels<Photo extends {box: unknown}>(groups: readonly RackGroup[], models: readonly RackModel[], photos: ReadonlyMap<string, Photo>): Map<string, {model: RackModel; photo: Photo} | null> {
    const options = new Map(groups.map(({id}) => [id, models.filter(model => model.image && photos.has(model.image) && model.collectionIds.includes(id))]));
    const used = new Set<string>();
    const picked = new Map<string, {model: RackModel; photo: Photo} | null>();
    for (const {id, label} of [...groups].sort((a, b) => options.get(a.id)!.length - options.get(b.id)!.length)) {
        const photo = (model: RackModel) => photos.get(model.image!)!;
        const score = (model: RackModel) => (used.has(model.id) ? 0 : 4) + (photo(model).box ? 2 : 0) + (namesStyle(label, model.name) ? 1 : 0);
        const choice = options.get(id)!.reduce<RackModel | undefined>((best, model) => !best || score(model) > score(best) ? model : best, undefined);
        if (choice) used.add(choice.id);
        picked.set(id, choice ? {model: choice, photo: photo(choice)} : null);
    }
    return picked;
}

/** Fotos que hace falta medir: unas pocas por grupo, primero las de modelos que dicen su estilo en el nombre. */
export function candidatePhotos(groups: readonly RackGroup[], models: readonly RackModel[], perGroup = 4): string[] {
    return [...new Set(groups.flatMap(({id, label}) => models.filter(model => model.image && model.collectionIds.includes(id))
        .sort((a, b) => Number(namesStyle(label, b.name)) - Number(namesStyle(label, a.name)))
        .slice(0, perGroup).map(model => model.image!)))];
}

/**
 * Título en una o dos líneas para escritorio. Uno largo («Primeros pasos», «Botas / Botines») se parte en el espacio
 * que deja las dos mitades más parejas; uno corto o de una sola palabra queda entero.
 */
export function titleLines(title: string, maxLength = 11): string[] {
    const text = title.trim();
    if (text.length <= maxLength || !/\s/.test(text)) return [text];
    let best = -1;
    for (let i = 0; i < text.length; i++) {
        if (!/\s/.test(text[i])) continue;
        const longest = (at: number) => Math.max(at, text.length - at - 1);
        if (best < 0 || longest(i) < longest(best)) best = i;
    }
    return [text.slice(0, best), text.slice(best + 1).trim()];
}

/**
 * Margen propio de la primera letra en la tipografía del título (Plus Jakarta Sans 800), en em. Se descuenta para que
 * el trazo empiece justo en el borde del texto: a 124 px, una «H» sin corregir queda 8 px adentro y una «T», en su lugar.
 */
export function sideBearing(line: string): number {
    const initial = line.normalize('NFD').charAt(0);
    if ('BDEFHIKLMNPR'.includes(initial)) return .062;
    if ('Ubhiklmnpr'.includes(initial)) return .046;
    if ('CGJOQSacdegoqu'.includes(initial)) return .031;
    return 0;
}
