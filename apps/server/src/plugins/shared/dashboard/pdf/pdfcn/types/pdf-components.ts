// Copiado de pdfcn (https://github.com/shadcn-labs/pdfcn, commit 1f0cd8a, base Forme), licencia MIT: ver LICENSE en esta carpeta.
import type { ReactNode } from "react";

/** CSS-like style object compatible with both Takumi and Forme */
export type Style = Record<string, unknown>;

/**
 * Base props shared by all pdfcn PDF components.
 */
export interface PDFComponentProps {
  style?: Style;
  children: ReactNode;
}
