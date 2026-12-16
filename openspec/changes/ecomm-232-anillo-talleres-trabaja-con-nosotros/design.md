## Context

ECOMM-232 adapta «Spin Ring Stats» y «Step Stack» de 21st.dev a la portada, con las reglas de movimiento de la tienda: nada pasa de 500 ms ni se repite en bucle, y todo respeta el movimiento reducido.

## Decisions

- El anillo no avanza solo. Así no necesita el botón de pausa que ECOMM-197 quitó a pedido del negocio. Cada giro dura 450 ms (el original, 1,5 s); las bandas de color y los botones cambian en 300 ms.
- `SpinRing` coloca todas las tarjetas desde un solo valor (`ring`); los botones, el teclado, el arrastre y el clic lateral lo mueven. Un destino guardado hace que dos pulsaciones seguidas avancen dos tarjetas. Solo la tarjeta del frente es interactiva: las laterales llevan `aria-hidden` y sus enlaces `tabIndex={-1}`, y un clic en ellas las trae al frente sin abrir el taller. Una línea `aria-live` anuncia la posición y el taller.
- Las tarjetas usan cinco familias de tonos con luces de 12 % como máximo y un velo negro del 25 %: el texto blanco queda en 5,7:1 o más en el punto más claro. axe no mide texto sobre degradados, así que el contraste se calculó aparte.
- `StepStack` conserva la hoja que se curva y se asienta, pero quita la deriva de la línea gigante y el balanceo continuo: todo sigue al desplazamiento y `requestAnimationFrame` se detiene al asentarse. Los resortes son más firmes (`k = 160`, rebote 0,2).
- Con movimiento reducido, el mazo y la versión fija van en el HTML y `motion-reduce` muestra una sola: el servidor y el navegador coinciden y no hay error de hidratación. El mazo es decorativo (`aria-hidden`); los lectores reciben los pasos en una lista.
- En el celular el mazo es más chico y va al 62 % del alto para no tapar el título. En pantallas anchas el título ocupa la mitad izquierda.
- Los pasos siguen el formulario real: confirmar Cevallos, negocio, tributación SRI, administrador, pagos y bancos, y revisión.

## Risks / Trade-offs

- La sección fija ocupa cuatro pantallas de desplazamiento.
- Con 15 talleres, solo cinco tarjetas se ven a la vez; el resto se alcanza girando el anillo o con «Ver los 15 talleres».
