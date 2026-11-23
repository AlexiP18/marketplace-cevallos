# vendure-prueba

A full-stack e-commerce application built with [Vendure](https://www.vendure.io/) and [Next.js](https://nextjs.org/docs).

## Project Structure

This is a monorepo using npm workspaces:

```
vendure-prueba/
├── apps/
│   ├── server/       # Vendure backend (GraphQL API, Admin Dashboard)
│   └── storefront/   # Next.js frontend
└── package.json      # Root workspace configuration
```

## Trabajo con OpenSpec, Linear, GitLab y Oracle Cloud

Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para crear ramas, vincular tareas ECOMM,
abrir merge requests y registrar la validación de los cambios.
El [flujo de OpenSpec](openspec/README.md) conserva requisitos, propuestas y tareas
en Git. Tras `npm ci`, ejecuta `npm run spec:list` y `npm run spec:validate`.
El [despliegue en Oracle Cloud](deploy/production/README.md) se ejecuta desde `main` protegida
y conserva evidencia de la revisión activa y de las comprobaciones públicas.

## Architecture and Requirements

The project follows [RNF-08: modular architecture](openspec/specs/modular-architecture/spec.md).
See the [architecture guide](docs/architecture.md) for domain ownership, layer boundaries,
integration rules and known coupling. The [OpenSpec catalog](openspec/README.md) contains
the functional and non-functional requirements.

## Getting Started

### Development

Start both the server and storefront in development mode:

```bash
npm run dev
```

Or run them individually:

```bash
# Start only the server
npm run dev:server

# Start only the storefront
npm run dev:storefront
```

### Access Points

- **Vendure Dashboard**: http://localhost:3000/dashboard
- **Shop GraphQL API**: http://localhost:3000/shop-api
- **Admin GraphQL API**: http://localhost:3000/admin-api
- **Storefront**: http://localhost:3001

### Admin Credentials

Use these credentials to log in to the Vendure Dashboard:

- **Username**: superadmin
- **Password**: superadmin

## Production Build

Build all packages:

```bash
npm run build
```

Start the production server:

```bash
npm run start
```

## Learn More

- [Vendure Documentation](https://docs.vendure.io)
- [Next.js Documentation](https://nextjs.org/docs)
- [Vendure Discord Community](https://vendure.io/community)
