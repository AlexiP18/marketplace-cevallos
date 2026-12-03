## Why
ECOMM-187: https://linear.app/joel-penaloza/issue/ECOMM-187

La ficha del producto del dashboard multivendedor dejaba guardar productos sin foto, sin peso o sin precios, con combinaciones de color repetidas y con cualquier número de fotos. Los valores comunes (estilos, suelas, capelladas, rangos) no se podían ocultar ni eliminar, y un valor en uso por una variante se podía borrar. Los contadores numéricos eran campos de texto sin ayuda, «Otro» seguía en «Ajuste por capellada», el peso solo se escribía en libras dentro de «Campos personalizados» y «Valores de faceta» aparecía sin uso.

## What Changes
- **Datos obligatorios:** nombre, código, género, tipo, estilo, al menos una foto, al menos una combinación de color, precio base mayor que cero, al menos un rango de talla, una capellada y una suela, y el peso por par con caja. El dashboard detiene el guardado, lista lo que falta con un enlace a cada bloque y marca cada campo. El servidor aplica las mismas reglas (`product-rules.ts`, suscriptor bloqueante de `ProductEvent`) al crear o al guardar la ficha; habilitar desde la lista sigue funcionando en productos anteriores incompletos.
- **Combinaciones de color:** se rechaza una combinación igual a una anterior por nombres (sin mayúsculas ni tildes) o por códigos (#000, #000000 y rgb(0,0,0) son el mismo color).
- **Fotos:** bloque propio con hasta 4 fotos, foto principal, mover y quitar. El servidor rechaza más de 4.
- **Contadores:** `NumberStepper` compartido con botones − y +, flechas del teclado (Mayús ×10) y coma decimal, en precios, margen, extras, rangos de talla y peso.
- **Precios:** «Otro» deja de ofrecerse en capelladas; sigue válido en los productos que ya lo tienen. «Total de extras» va bajo «Extras u otros ajustes».
- **Administrar:** cada taller elige qué valores aparecen en la lista, elimina también los comunes (solo para su taller) y los restaura. Un valor que usa un producto vigente o sus variantes vigentes no se elimina. Migración `1791780200000-workshop-catalog-visibility` (`hidden`, `removed`).
- **Peso por par con caja:** bloque propio en la columna derecha, encima de Clasificación, en kg o lb con su equivalencia; se guarda en kg.
- **Valores de faceta:** se quita el bloque. Las facetas no tienen uso: categorías y filtros salen de Género, Tipo y Estilo (ECOMM-80) y la tienda no muestra facetas. Clasificación ocupa su lugar.
- **Variantes:** el bloque «Variantes de producto» lleva a «Gestionar variantes». Después de crear un producto se abre esa página.

## Impact
- Nuevos módulos compartidos del dashboard: `shared/dashboard/number-stepper.tsx`, `hidden-field.tsx` y `required-fields.tsx`. El plugin de envíos marca el peso con el estado compartido de datos obligatorios, sin importar componentes del catálogo.
- El suscriptor del catálogo lee el campo `pesoParKg` que define el plugin de envíos (acoplamiento registrado en `docs/architecture.md`).
- Las facetas existentes quedan en la base; no se borran.
