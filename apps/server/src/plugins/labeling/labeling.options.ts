export const LABELING_OPTIONS = Symbol('LABELING_OPTIONS');
export type LabelingOptions = {
    privateFiles: string;
    /** ECOMM-142: origen de la tienda, para el QR y la página del taller en las etiquetas. */
    storefrontUrl?: string;
};
