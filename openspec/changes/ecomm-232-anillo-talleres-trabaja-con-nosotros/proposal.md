## Why

- Los talleres del inicio pasaban en un carrusel continuo que no se podía mover a mano.
- La invitación a vender era un bloque con un botón: no explicaba qué pide el registro de un taller.

## What Changes

- Talleres en un anillo 3D con el estilo «Spin Ring Stats»: gira una tarjeta a la vez con flechas, teclado, arrastre o un clic en una tarjeta lateral. Cada tarjeta muestra el nombre, el logo, la cantidad de productos y el enlace al taller.
- Sección «Trabaja con nosotros» con el estilo «Step Stack»: los seis pasos del registro suben al desplazar la página y la sección termina con «Registrar mi taller». Reemplaza a la invitación anterior.

## Impact

- Capacidad: `storefront-shopping` (modifica «Carrusel de talleres en el inicio»; agrega «Trabaja con nosotros en el inicio» y «Pasos que suben al desplazar»).
- Código: `apps/storefront`. Sin cambios en el servidor ni dependencias nuevas: usa `motion`, ya instalado, en lugar de framer-motion.
