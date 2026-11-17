import { professionalTheme } from './pdfcn/themes/professional';
import type { PdfcnTheme } from './pdfcn/types/pdf-themes';

/**
 * Tema de los PDF de CalzArte (ECOMM-86): parte del tema «professional» de pdfcn con el color de la marca y
 * Helvetica en títulos y texto. Helvetica es una fuente estándar del PDF y cubre tildes, ñ y signos del español.
 */
export const calzarteTheme: PdfcnTheme = {
    ...professionalTheme,
    name: 'calzarte',
    colors: { ...professionalTheme.colors, primary: '#A04018', accent: '#A04018', foreground: '#0F172A', mutedForeground: '#64748B', border: '#E2E8F0', muted: '#F8F5F1' },
    spacing: { ...professionalTheme.spacing, componentGap: 10, paragraphGap: 6, sectionGap: 18, page: { marginTop: 36, marginRight: 36, marginBottom: 48, marginLeft: 36 } },
    typography: {
        body: { fontFamily: 'Helvetica', fontSize: 9, lineHeight: 1.4 },
        heading: { ...professionalTheme.typography.heading, fontFamily: 'Helvetica' },
    },
};

/** A4 en puntos: vertical para documentos y horizontal para tablas anchas. */
export const A4_PORTRAIT = { width: 595.28, height: 841.89 } as const;
export const A4_LANDSCAPE = { width: 841.89, height: 595.28 } as const;
export const BRAND = 'CalzArte — GAD Cevallos HUB';
