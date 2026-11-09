## 1. Configuración reproducible

- [x] 1.1 Fijar el CLI y lockfile y generar las skills de Codex conservando el contexto existente.
- [x] 1.2 Añadir los comandos npm, reglas de contexto y referencias ECOMM en instrucciones y plantilla MR.

## 2. Catálogo existente

- [x] 2.1 Añadir propósitos y escenarios ausentes y reorganizar el texto extenso sin eliminar criterios normativos previos.
- [x] 2.2 Validar las 17 capacidades y este cambio en modo estricto, y comprobar la conservación del texto original.

## 3. Entrega

- [x] 3.1 Validar el YAML del nuevo job con GitLab y comprobar los comandos npm de OpenSpec.
- [x] 3.2 Publicar el MR vinculado a ECOMM-50, comprobar su pipeline y dejar la tarea en revisión con evidencia.

## Evidencia

- `npm run spec:validate`: 17 capacidades y un cambio válidos en modo estricto.
- Comprobación de conservación: todos los títulos, escenarios y frases normativas previas de las seis capacidades siguen presentes.
- `npm run spec:list` y `npm run spec:changes`: catálogo y progreso disponibles.
- Lint de GitLab: YAML válido, sin errores ni advertencias.
- Prueba aislada del comando CI: rechaza una spec sin `Purpose` y un archivo con tareas pendientes; acepta ambos documentos cuando se corrigen.
- La aprobación, combinación y comprobación de producción quedan fuera de estas tareas de implementación.
- [MR !6](https://gitlab.com/developer_joelpp/marketplace-cevallos/-/merge_requests/6) enlazado automáticamente con ECOMM-50, en revisión. [Pipeline 3043050206](https://gitlab.com/developer_joelpp/marketplace-cevallos/-/pipelines/3043050206): `openspec-validate` y `type-check` correctos.
