---
type: minor
areas:
  - catalog
---

## Intent

ECOMM-232: los talleres del inicio pasan del carrusel continuo a un anillo 3D con el estilo «Spin Ring Stats», y una sección nueva «Trabaja con nosotros» cuenta con «Step Stack» los seis pasos del registro de taller. Esa sección reemplaza a la invitación anterior para vender.

## Invariants

- El anillo no avanza solo y no tiene botón de pausa (ECOMM-197). Cada giro dura 450 ms; con movimiento reducido el cambio es inmediato.
- Solo la tarjeta del frente es enfocable y leída; las laterales llevan `aria-hidden` y un clic las trae al frente sin abrir el taller.
- El mazo de pasos sigue al desplazamiento y detiene `requestAnimationFrame` al asentarse; no hay deriva ni balanceo continuos.
- Con movimiento reducido, `motion-reduce` muestra la versión fija del mazo; las dos versiones van en el HTML para que la hidratación coincida.

## Integration guidance

- Componentes genéricos nuevos: `components/ui/spin-ring.tsx` (`SpinRing`) y `components/ui/step-stack.tsx` (`StepStack`, con la prop `still`).
- `features/seller/workshops/workshop-ring.tsx` reemplaza a `workshop-carousel.tsx`, que se borró junto con su CSS `workshop-marquee`. `WorkshopSlide` suma `count` y `unit` y ya no lleva `band`.
- `site/home/join-us.tsx` exporta `JOIN_STEPS`; si el formulario de registro cambia de pasos, actualiza esta lista y los textos.
- Textos nuevos: `Workshops.ring.previous`, `next`, `position` y `unit`; `Home.joinUs.*`. `.maker-invitation` se reemplazó por `.join-us-night`.

## Verification

- `tests/site/join-us-ecomm232.test.mjs`, `tests/seller/workshop-carousel.test.mjs`, tipos, ESLint y `npm run upgrade:validate`.
- En el navegador: el anillo gira con botones, flechas, arrastre y clic lateral; los pasos suben al desplazar y quedan fijos con movimiento reducido.
