## Context

`ReceiptsView` abre el modal de ubicar desde el botón «Ubicar cajas escaneando», desde «Ubicar en perchas» del panel de pares sin percha y desde `?pestana=ubicar`. El modal elige percha en `PairPlacementCard`, que solo lista perchas activas.

## Decisions

- **Una sola entrada:** `openPlacement()` es el único camino al modal y comprueba `noActiveShelf`. Mientras cargan las perchas (`undefined`) no hace nada, para no abrir un modal que después se cierra.
- **Botón habilitado, con explicación:** sin percha activa, «Ubicar cajas escaneando» sigue enfocable y anuncia por `aria-describedby` que hace falta una percha. Al pulsarlo explica el motivo en un mensaje flotante y, si el usuario tiene `UpdateSeller`, lleva el foco al formulario de crear percha. Un botón desactivado no diría por qué.
- **El contenedor del formulario de creación** lleva `data-new-shelf`. `data-shelf-designer` ya marca el formulario de `ShelfDesigner`, que también se usa al editar una percha.
- **Contraste de los mensajes:** en claro, `showActionToast` pone el texto en `color-mix(in oklab, var(--tono) 70%, var(--foreground))`. El fondo sigue siendo el de sonner. En oscuro no cambia.

## Risks

- El cambio de color de los mensajes alcanza a todo el dashboard en modo claro: el texto se ve más oscuro que antes.
