## Implementation
- [x] 1.1 Solo el administrador del taller reporta (servidor y dashboard).
- [x] 1.2 Un strike vigente por reporte entre el taller y el cliente.
- [x] 1.3 Total del pedido en los casos y en la evidencia.
- [x] 1.4 Integración `reputation-cases.integration.ts` de punta a punta.

## Evidence
- **Integración `reputation-cases`:** PASS, sobre una base temporal.
- **Pruebas unitarias:** `test/ecomm175.test.cjs`.
- **Base real:** las consultas nuevas se ejecutaron en modo solo lectura.
