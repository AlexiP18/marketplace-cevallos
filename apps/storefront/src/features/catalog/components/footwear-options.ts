// Valores que viajan como filtros al backend (no son etiquetas traducibles): coinciden con los atributos del catálogo.
export const sizes = Array.from({ length: 11 }, (_, i) => String(i + 34));
export const materialLabels = [
  "cuero graso",
  "cuero nobuck",
  "cuero liso",
  "charol",
  "gamuza",
];
export const soleLabels = ["caucho vulcanizado", "tr", "pu", "eva ligera"];
