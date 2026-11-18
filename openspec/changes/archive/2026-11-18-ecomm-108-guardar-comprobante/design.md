## Causa
`@vendure-io/ui` construye `Button` sobre `@base-ui/react/button`. Su `useButton` añade `type: 'button'` a los botones nativos, salvo que se indique otro tipo. Los demás formularios propios ya declaraban `type="submit"`. Los dos de Pagos y despacho no, así que su `onSubmit` nunca se ejecutaba.

## Prevención
La prueba recorre los `.tsx` de `plugins/*/dashboard`. En cada `<form onSubmit>` exige un `<Button type="submit">` o un `<button>` nativo, que sí envía por defecto. Aplicada a la versión anterior de la pantalla, señala exactamente las líneas 72 y 78.
