## Context
`deploy.sh` ya encapsulaba la activación con respaldo y rollback, y dependía de rutas `/home/boxd/...`. El acceso a boxd se hacía con su CLI y un token de organización.

## Decisions
- **Usuario `boxd` en Oracle:** se conserva el usuario y las rutas para reutilizar `deploy.sh` y `compose.yml` sin reescribirlos. Así el cambio se limita al transporte (SSH) y al primer despliegue.
- **SSH con clave exclusiva:** la clave ED25519 de CI solo está autorizada para `boxd`, sin reenvío de puertos ni terminal. `StrictHostKeyChecking=yes` con `known_hosts` versionado evita confiar en el primer contacto.
- **Mismo contrato con el verificador:** `ci-deploy.sh` produce `{exit_code, output}`, el formato que daba `boxd machine exec --json`. Por eso `verify-deployment.mjs` no cambia de lógica.
- **HTTPS en la máquina:** nginx de entrada con certbot reenvía al nginx interno existente, que pasa a escuchar solo en loopback. El interno recupera la IP real con `real_ip`.
- **Puerto 2222 adicional:** la red del propietario bloquea el 22 de salida. GitLab sigue usando el 22.

## Risks
- **Sin copias automáticas:** no hay copia diaria de la máquina, como la que hacía boxd. Queda documentado como pendiente.
- **Datos de desarrollo:** contraseñas de prueba y credenciales cifradas con la clave de desarrollo. El runbook indica cambiar la del superadministrador y reconectar PayPal y Cloudinary.
