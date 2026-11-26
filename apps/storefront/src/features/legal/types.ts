/** ECOMM-134: documento legal versionado tal como lo entrega la Shop API; el servidor es la fuente del texto. */
export type LegalBlock =
    | {type: 'heading'; text: string}
    | {type: 'paragraph'; text: string}
    | {type: 'list'; ordered: boolean; items: string[]}
    | {type: 'link'; text: string; href: string};

export interface LegalDocument {
    code: string;
    version: string;
    title: string;
    acceptLabel: string;
    /** Huella SHA-256 del texto; se envía al aceptarlo. */
    hash: string;
    pages: LegalBlock[][];
}
