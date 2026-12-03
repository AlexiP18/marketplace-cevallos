# Plan de observabilidad UX self-hosted con OpenReplay (`CalzArte`)

Este documento define la arquitectura recomendada, el aislamiento de infraestructura y los controles obligatorios de privacidad (LOPDP de Ecuador) para incorporar observabilidad UX en `apps/storefront` mediante **OpenReplay**, enfocada en medir el abandono real del flujo de reserva con TTL de 45 minutos y carga de comprobantes sin comprometer datos sensibles ni los servicios transaccionales.

## 1. Separación estricta de infraestructura

La instancia actual de producción en Oracle Cloud (`157.151.232.8`, descrita en [deploy/production/README.md](../deploy/production/README.md)) ejecuta juntos `cevallos-api`, `cevallos-worker`, `cevallos-admission`, `cevallos-storefront`, PostgreSQL 16 y Redis 7. **No se debe instalar OpenReplay en ese mismo servidor** por tres motivos operativos:

1. **Contención de CPU, memoria y disco**: OpenReplay (ClickHouse, PostgreSQL propio, Redis propio y servicios de ingesta de grabaciones DOM) compite directamente por memoria RAM e I/O de disco con las colas BullMQ de reservas FIFO y el Worker de PDF/Excel.
2. **Disponibilidad ante picos**: una saturación de ingesta de sesiones no debe degradar la latencia del checkout ni de los bloqueos de inventario.
3. **Aislamiento de superficie**: mantener los registros de comportamiento UX en un subdominio y base física separados reduce el radio de impacto ante errores de configuración.

### Topología sugerida

* **Subdominio dedicado**: `https://replay.marketplace-cevallos.com` apuntando a un nodo separado (por ejemplo, una instancia dedicada con al menos 4 vCPU, 8 a 16 GB de RAM y almacenamiento independiente).
* **Retención acotada**: políticas automáticas de borrado cada **7 a 14 días** para sesiones y trazas de red, conservando únicamente métricas agregadas de embudo.
* **Despliegue fuera de repositorio crítico**: las claves del proyecto se inyectan únicamente por variable de entorno en tiempo de compilación/ejecución (`NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY` y `NEXT_PUBLIC_OPENREPLAY_INGEST_URL`) fuera de Git.

## 2. Privacidad, LOPDP y enmascaramiento estricto

Las sesiones de compradores contienen datos personales, tributarios (cédula y RUC) y evidencia bancaria (comprobantes de transferencia). La captura debe cumplir el principio de minimización:

1. **Ámbito exclusivo**: habilitar el tracker únicamente en el **Storefront público**, cuando exista `NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY` y consentimiento explícito del visitante (alineado con `apps/storefront/src/app/[locale]/tratamiento-de-datos`). **Nunca cargar en `/dashboard`**.
2. **Configuración obligatoria del tracker**:
   * `defaultInputMode: 2`: ignora por defecto todos los valores escritos en entradas de texto, selección y áreas de texto.
   * `obscureTextEmails: true`: enmascara automáticamente direcciones de correo detectadas en el DOM.
   * `obscureTextNumbers: true`: enmascara secuencias numéricas visibles en el DOM (importes individuales, cédulas, RUC, cuentas bancarias, teléfonos).
   * `capturePerformance: true`: captura Core Web Vitals (`LCP`, `INP`, `CLS`) y errores JavaScript sin contenido de formularios.
   * **Sanitización de red (`network`)**: `capturePayload: false`, excluyendo cuerpos de petición/respuesta (`requestBody`, `responseBody`) y filtrando las cabeceras `Authorization`, `Cookie` y `vendure-auth-token`.
3. **Zonas explícitas con `data-openreplay-obscured` o `data-openreplay-hidden`**:
   * Identificación personal y tributaria (`identificacion`, `ruc`) en cuenta, checkout y registro de talleres (`seller-registration-form.tsx`).
   * Teléfonos, direcciones exactas y referencias personales en checkout (`shipping-address-step.tsx`, `contact-step.tsx`) y perfil de cliente.
   * Datos de cuentas bancarias y enlaces de billetera mostrados al comprador (`manual-payment-panel.tsx`, `copy-button.tsx`).
   * Carga y previsualización de imágenes o archivos de comprobantes de transferencia (`proof-upload.tsx`, `manual-payment-panel.tsx`): marcar el contenedor de vista previa con `data-openreplay-hidden` para no capturar imágenes bancarias del usuario.
   * Formularios de autenticación, registro y cambio/recuperación de contraseña (`sign-in`, `register`, `forgot-password`, `reset-password`).

## 3. Embudos y eventos de negocio (sin datos personales)

Los eventos personalizados (`tracker.event(name, payload)`) deben enviar solo códigos categóricos e identificadores de catálogo/estado no personales, nunca nombres, correos, cédulas ni códigos de pedido reales si pudieran vincularse sin seudonimización:

| Área del recorrido | Eventos sugeridos | Pregunta de producto que responde |
| :--- | :--- | :--- |
| **Reserva con TTL (45 min)** | `checkout_reservation_started`, `checkout_step_completed`, `checkout_reservation_expired` | En qué paso exacto del checkout abandonan los compradores antes o después de comprometer inventario |
| **Pago y comprobantes** | `payment_method_selected`, `payment_bank_copied`, `payment_proof_validation_error`, `payment_proof_submitted` | Qué método de pago genera fricción, si fallan campos del comprobante (`referencia`, `institución`, `archivo`) y cuántos desisten antes de subirlo |
| **Tallas y conversión B2C/B2B** | `size_guide_opened`, `foot_measure_applied`, `b2b_whatsapp_quote_clicked` | Si la calculadora de largo del pie en milímetros ayuda a completar la selección de talla y qué modelos concentran consultas mayoristas |

## 4. Fases de adopción y criterio de salida a producción

1. **Fase 1 (Entorno de pruebas aislado)**: desplegar el nodo OpenReplay en infraestructura dedicada e instrumentar el módulo de carga opcional en el Storefront detrás de `NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY`.
2. **Fase 2 (Auditoría de privacidad antes de activar en producción)**: ejecutar un recorrido completo de prueba (registro, medida de pie, checkout con transferencia bancaria y error simulado de comprobante) y verificar en el reproductor y en la base de ingesta de OpenReplay que **no aparece ningún valor legible** de cédula/RUC, correo, contraseña, cuenta bancaria, token de sesión ni vista previa del comprobante en DOM, consola ni trazas de red.
3. **Fase 3 (Muestreo controlado en producción)**: activar inicialmente con muestreo acotado (por ejemplo 20 % a 30 % de sesiones del Storefront) y revisar semanalmente los embudos de reserva y comprobante junto con el consumo de disco del nodo dedicado.
