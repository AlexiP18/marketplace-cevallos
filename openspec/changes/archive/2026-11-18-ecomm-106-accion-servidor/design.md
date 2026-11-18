## Por qué recargar
Next no conserva las acciones del build anterior. La protección contra este desfase de versiones (skew protection) depende de una infraestructura que boxd no ofrece. La recarga trae el HTML y el JS del build activo, y la siguiente acción funciona.

Antes de recargar se avisa al comprador, porque los datos del formulario se pierden y debe repetir la acción.

## Sin bucles
`sessionStorage` guarda la hora de la última recarga. Si el error se repite en menos de 30 s, se muestra como cualquier otro error, porque sería otra causa. Sin `sessionStorage` (modo privado estricto) se recarga igualmente.

## Capas
1. **`catch` locales:** es donde ocurre casi siempre, porque los formularios capturan el error para mostrarlo.
2. **`unhandledrejection`:** cubre las acciones llamadas sin `catch`.
3. **`error.tsx`:** cubre las acciones de formularios (`useActionState`) que propagan el error al límite de la página. Por la regla de arquitectura de la tienda, `app/` solo reexporta; la lógica está en `site/locale-error.tsx`.

## Alternativa descartada
`deploymentId` en `next.config` exigiría pasar un id de despliegue al build en `deploy.sh`, y no evita el error en una pestaña que no navega.
