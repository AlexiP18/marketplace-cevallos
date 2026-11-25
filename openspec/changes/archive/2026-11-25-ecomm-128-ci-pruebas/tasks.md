## Implementation
- [x] 1.1 Job de pruebas del servidor.
- [x] 1.2 Job informativo de `npm audit`.
- [x] 1.3 Validación del YAML y simulación local.

## Evidence
- `glab ci lint`: «CI/CD YAML is valid!».
- **Simulación del job en local**, sobre `main` con `npm ci`: `APP_ENV=dev JWT_SECRET=… node --test test/*.test.cjs` da 281 pruebas en verde y ninguna falla.
- El pipeline de esta MR ejecuta los dos jobs nuevos.
