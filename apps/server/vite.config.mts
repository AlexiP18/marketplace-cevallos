import { vendureDashboardPlugin } from '@vendure/dashboard/vite';
import { join, resolve } from 'path';
import { pathToFileURL } from 'url';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import { dashboardSessionGuardScript } from './src/plugins/security/dashboard/session-guard';
import { DASHBOARD_BUNDLE_PATCHES, isDashboardBundleChunk, patchDashboardBundle } from './src/plugins/shared/dashboard/bundle-patches';

/** ECOMM-178: dependencias que importan las extensiones del dashboard (ver `optimizeDeps`). */
export const DASHBOARD_EXTENSION_DEPS = ['fabric', 'bwip-js', 'qrcode', 'gql.tada', 'react-dom/server', '@formepdf/react', '@formepdf/core/worker', '@zxing/library'];

/** ECOMM-135: ajustes aplicados al bundle del dashboard; en la compilación deben aplicarse todos. */
const appliedBundlePatches = new Set<string>();

export default defineConfig({
    base: '/dashboard',
    publicDir: resolve(__dirname, 'dashboard-public'),
    build: {
        outDir: join(__dirname, 'dist/dashboard'),
    },
    optimizeDeps: {
        // ECOMM-178: dependencias de nuestras extensiones (etiquetas, escáner, PDF) que Vite descubría al abrir esas
        // páginas. Al descubrirlas volvía a empaquetar las dependencias con el dashboard abierto; el navegador mezclaba
        // módulos de las dos versiones y, al cambiar de cuenta, el inicio de sesión quedaba en blanco hasta un Ctrl+Shift+R.
        // Preparándolas al arrancar, la versión no cambia durante la sesión.
        include: DASHBOARD_EXTENSION_DEPS,
    },
    plugins: [
        vendureDashboardPlugin({
            // Keep the dashboard shell and extensions on the same bundled contexts.
            useExperimentalBundle: true,
            disablePlugins: { bundleEntry: true },
            // The vendureDashboardPlugin will scan your configuration in order
            // to find any plugins which have dashboard extensions, as well as
            // to introspect the GraphQL schema based on any API extensions
            // and custom fields that are configured.
            vendureConfigPath: pathToFileURL('./src/vendure-config.ts'),
            // Points to the location of your Vendure server.
            // In production, 'auto' lets the dashboard derive the API URL from the
            // server that serves it. In development, we use explicit defaults so that
            // the Vite dev server can reach the Vendure backend.
            api: process.env.NODE_ENV === 'production'
                ? { host: 'auto', port: 'auto' }
                : { host: 'http://localhost', port: 3000 },
            // When you start the Vite server, your Admin API schema will
            // be introspected and the types will be generated in this location.
            // These types can be used in your dashboard extensions to provide
            // type safety when writing queries and mutations.
            gqlOutputPath: './src/gql',
            theme: {
                light: {
                    background: '#FAF8F5', foreground: '#0F172A',
                    card: '#FFFFFF', 'card-foreground': '#0F172A',
                    popover: '#FFFFFF', 'popover-foreground': '#0F172A',
                    primary: '#A04018', 'primary-foreground': '#FFFFFF',
                    secondary: '#F0EBE3', 'secondary-foreground': '#334155',
                    muted: '#F0EBE3', 'muted-foreground': '#475569',
                    accent: '#F7E8DF', 'accent-foreground': '#843210',
                    border: '#E2DDD5', input: '#8A8177', ring: '#A04018',
                    sidebar: '#0F172A', 'sidebar-foreground': '#D8E0EC',
                    'sidebar-primary': '#F3B48C', 'sidebar-primary-foreground': '#0F172A',
                    'sidebar-accent': '#28364C', 'sidebar-accent-foreground': '#FFFFFF',
                    'sidebar-border': '#334155', 'sidebar-ring': '#F3B48C',
                    'chart-1': '#A04018', 'chart-2': '#2563A0', 'chart-3': '#167563',
                    'chart-4': '#8056A3', 'chart-5': '#947019',
                    brand: '#A04018', 'brand-foreground': '#FFFFFF',
                },
                dark: {
                    background: '#101722', foreground: '#F2F0EB',
                    card: '#192230', 'card-foreground': '#F2F0EB',
                    popover: '#192230', 'popover-foreground': '#F2F0EB',
                    primary: '#F3B48C', 'primary-foreground': '#341A0E',
                    secondary: '#253142', 'secondary-foreground': '#E2E8F0',
                    muted: '#222D3C', 'muted-foreground': '#AFBDCE',
                    accent: '#3B2A24', 'accent-foreground': '#FFD1AF',
                    border: '#354254', input: '#6B7C93', ring: '#F3B48C',
                    sidebar: '#0B111C', 'sidebar-foreground': '#D8E0EC',
                    'sidebar-primary': '#F3B48C', 'sidebar-primary-foreground': '#341A0E',
                    'sidebar-accent': '#28364C', 'sidebar-accent-foreground': '#FFFFFF',
                    'sidebar-border': '#2C394D', 'sidebar-ring': '#F3B48C',
                    'chart-1': '#F3B48C', 'chart-2': '#7DB9ED', 'chart-3': '#6ED4B5',
                    'chart-4': '#C4A1EB', 'chart-5': '#E2CB79',
                    brand: '#F3B48C', 'brand-foreground': '#341A0E',
                },
                additionalStylesheets: [resolve(__dirname, 'src/plugins/multivendor/dashboard/administration.css')],
            },
        }),
        {
            // ECOMM-135: selector de imágenes sin SVG y con los formatos permitidos; interfaz en español de Ecuador.
            name: 'cevallos-dashboard-bundle-patches',
            transform(code, id) {
                if (!isDashboardBundleChunk(id)) return;
                const result = patchDashboardBundle(code);
                if (!result.applied.length) return;
                result.applied.forEach(patch => appliedBundlePatches.add(patch));
                return { code: result.code, map: null };
            },
            buildEnd(error) {
                if (error || this.meta.watchMode) return;
                const missing = DASHBOARD_BUNDLE_PATCHES.map(patch => patch.id).filter(id => !appliedBundlePatches.has(id));
                if (missing.length) throw new Error(`Revisar los ajustes del bundle de Vendure (${missing.join(', ')}): el código del dashboard cambió.`);
            },
        },
        {
            name: 'cevallos-themed-dashboard-entry',
            transform(code, id) {
                if (!/\/@vendure\/dashboard\/dist\/bundle\/chunks\/main-[^/?]+\.js(?:\?.*)?$/.test(id.replaceAll('\\', '/'))) return;
                // Vendure 3.7.3 bakes in "/"; emitted assets lose its module-path base detection.
                const entry = 'const processedBaseUrl = deriveBaseUrl(typeof import.meta?.url === "string" ? import.meta.url : "", "/");';
                if (!code.includes(entry)) throw new Error('Revisar la base del bundle de Vendure: la entrada del SDK cambió.');
                return { code: code.replace(entry, entry.replace('"/");', 'import.meta.env.BASE_URL);')), map: null };
            },
            transformIndexHtml: {
                order: 'pre',
                // Vendure 3.7's bundle entry omits additionalStylesheets and loads its defaults last.
                handler: html => html.replace(
                    /<link\s+rel="icon"[^>]*>/,
                    '<link rel="icon" type="image/x-icon" href="/favicon.ico" /><link rel="icon" type="image/svg+xml" href="/favicon.svg" /><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
                ).replace(
                    /<script\s+type="module"\s+src="[^"]*src\/app\/main\.jsx"\s*><\/script>/,
                    // El guardián de sesión va antes del bundle para cubrir su primera consulta.
                    `${dashboardSessionGuardScript()}<script type="module">import "/dist/bundle/dashboard.css"; import "/src/app/styles.css"; import "/dist/bundle/main.js";</script>`,
                ),
            },
        },
    ],
    resolve: {
        alias: {
            // This allows all plugins to reference a shared set of
            // GraphQL types.
            '@/gql': resolve(__dirname, './src/gql/graphql.ts'),
            'shadcn/tailwind.css': createRequire(import.meta.url).resolve('shadcn/tailwind.css', { paths: [__dirname] }),
        },
    },
});
