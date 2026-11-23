# vendure-prueba Project Instructions

This project was generated with `@vendure/create`.

## Workspace Layout

- Vendure backend: `apps/server`
- Next.js storefront: `apps/storefront`
- Start both apps: `npm run dev`
- Start only the server: `npm run dev:server`
- Start only the storefront: `npm run dev:storefront`
- Backend custom code belongs in `apps/server/src/plugins`
- Backend runtime configuration is in `apps/server/src/vendure-config.ts`
- Backend static assets and email templates live in `apps/server/static`

## Vendure Development

- Prefer implementing custom functionality as a Vendure plugin.
- Use `npx vendure add` to scaffold plugins, entities, services, API extensions, and job queues.
- Read environment variables in `vendure-config.ts` and pass values into plugins through `Plugin.init()` options.
- Create job queues in `onModuleInit()` or `onApplicationBootstrap()`, then reuse the queue when adding jobs.
- Pass `RequestContext` to Vendure services and `TransactionalConnection` methods when it is available.
- Do not commit `.env` values or generated runtime data.
- Do not use `dbConnectionOptions.synchronize: true` for production data.

## Modular Architecture — RNF-08

- Apply [the architecture guide](docs/architecture.md) and [RNF-08](openspec/specs/modular-architecture/spec.md) across the backend, dashboard, storefront and Worker.
- Keep each change in its owning domain. Resolvers/controllers handle transport and authorization; services own business rules and transactions; entities/migrations define persistence; UI components handle presentation and interaction.
- Keep authoritative pricing, stock, permissions and identifier rules in the backend. Frontend previews do not replace server validation.
- Reuse Vendure services and `TransactionalConnection`; do not add a repository wrapper, interface or new layer solely to mirror an existing call.
- Integrate domains through explicitly exported services, contracts or events. Do not import another module's UI internals or mutate its data while bypassing its invariants. Document channel-scoped reporting queries that join domains.
- Inject plugin options through provider tokens. Services must not import their plugin registration class to read static options or create circular imports.
- Keep code shared by the browser and Worker free of backend services, database access and secrets; isolate platform-specific adapters.
- Before changing a contract, find its callers, jobs, tests and migrations. Update those consumers together and run the affected integration checks.
- Record existing coupling in the architecture guide and reduce it when the related behavior changes. Broad refactors require a concrete need; do not introduce microservices or generic abstractions to satisfy this requirement.

## Commands

- Start development: `npm run dev`
- Build: `npm run build`

## OpenSpec, Linear, GitLab and Oracle Cloud

- Follow [the OpenSpec workflow](openspec/README.md) and [CONTRIBUTING.md](CONTRIBUTING.md). Reuse the existing ECOMM issue before creating another.
- For behavior changes, use `openspec/changes/ecomm-<id>-<description>/` for proposal, design, tasks and capability deltas before implementation. Reference the issue and affected capabilities in the MR; keep checked tasks consistent with actual evidence.
- For tooling, documentation or refactors that preserve behavior, explain the scope and use `skip_specs: true` in the change metadata instead of inventing a functional capability.
- Use the repository-pinned CLI through `npm exec -- openspec ...` when a skill shows a bare `openspec` command. Project skills live in `.agents/skills/openspec-*`; regenerate them with `npm run spec:setup` after a deliberate CLI upgrade.
- Run `npm run spec:validate` before publishing. Archive completed changes and synchronize behavior deltas before merge. Archiving in a branch does not mean the MR was merged or production updated.
- OpenSpec validation checks document structure, not runtime compliance. Record omitted checks and retain unverified requirements as pending in Linear.
- Production runs on an Oracle Cloud machine (Ashburn, `157.151.232.8`) since ECOMM-111; boxd is no longer used. Follow [the deployment runbook](deploy/production/README.md); reuse GitLab's protected-main deployment and keep secrets and persistent data outside releases.
- For tasks that include production delivery, inspect the deployment job, its `deployment.json`, active SHA and public URL. Record that evidence in Linear through its existing integration/tools. A merged MR, automatic Linear status, archived change or passing MR pipeline does not prove production delivery.
- After a failed production verification, inspect the active revision and services before retrying. Never claim database rollback from the existing code rollback, or copy cloud runtime data into Git.

## Quality Checks

- Run `npm run build` after changing backend code.
- Run targeted tests for the package or feature you changed.
