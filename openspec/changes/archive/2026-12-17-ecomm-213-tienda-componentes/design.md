## Context

Los doce diseños de referencia vienen de 21st.dev y devl.dev, escritos para otra base: Radix, `framer-motion` y datos de ejemplo. La tienda usa Base UI, `motion` v14 con `LazyMotion domAnimation`, tokens propios y tres idiomas.

## Goals / Non-Goals

- Meta: llevar cada diseño a la pantalla pedida con los datos, tokens y textos de la tienda.
- Fuera de alcance: cambios en el servidor, avisos por correo o del navegador, y un centro de avisos guardado en la cuenta.

## Decisions

- **Solo datos reales.** No se copiaron los testimonios, las métricas ni los correos de ejemplo. El pie usa fotos del catálogo; «Crear cuenta» nombra talleres activos y rotula como «Ejemplo» el seguimiento que muestra.
- **Los avisos se calculan, no se guardan.** Salen del avance de los pedidos de los últimos 14 días y de los strikes vigentes. El ID de cada aviso incluye el estado: si el pedido avanza, aparece uno nuevo. Lo descartado se guarda en el navegador, por cliente.
- **El medidor orienta; el servidor decide.** El único requisito es el del servidor, de 8 a 72 caracteres. Lo demás es una estimación y no bloquea el envío. La contraseña no sale del navegador para evaluarla.
- **Sin barra de envío gratis en el carrito.** La Shop API no expone el monto de la promoción, y un número fijo en la tienda quedaría mal cuando el administrador la cambie.
- **Sin «reportar enlace roto» ni aviso de correo ya registrado.** No hay dónde guardar el reporte, y confirmar que un correo existe revela cuentas.
- **Estrellas enteras.** El servidor solo acepta de 1 a 5.
- **El sobre y el sello se mueven una vez.** Con movimiento reducido aparecen en su estado final. La preferencia se lee con `useCalmMotion`, que responde igual que el servidor en el primer dibujo.
- **`domMax` aparte.** Solo la pila de avisos necesita arrastre; se carga al abrir la campana.

## Risks / Trade-offs

- Lo descartado no se comparte entre navegadores.
- La campana consulta cada 60 segundos con la pestaña visible.
- La estimación de la contraseña usa una lista corta de palabras comunes; una palabra que no está en ella cuenta como desconocida.
