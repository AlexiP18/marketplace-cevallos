import { vendureDashboardPlugin } from '@vendure/dashboard/vite';
import { join, resolve } from 'path';
import { pathToFileURL } from 'url';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';

export default defineConfig({
    base: '/dashboard',
    publicDir: resolve(__dirname, 'dashboard-public'),
    build: {
        outDir: join(__dirname, 'dist/dashboard'),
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
                    background: '#f3f6f4', foreground: '#192f2a',
                    card: '#ffffff', 'card-foreground': '#192f2a',
                    primary: '#17634b', 'primary-foreground': '#ffffff',
                    secondary: '#e8efeb', 'secondary-foreground': '#264b3e',
                    muted: '#edf2ef', 'muted-foreground': '#556962',
                    accent: '#e1eee7', 'accent-foreground': '#174a37',
                    border: '#d8e2dc', input: '#d0ddd5', ring: '#39826b',
                    sidebar: '#122d25', 'sidebar-foreground': '#e6f0ec',
                    'sidebar-primary': '#9de0c2', 'sidebar-primary-foreground': '#122d25',
                    'sidebar-accent': '#244b3c', 'sidebar-accent-foreground': '#ffffff',
                    'sidebar-border': '#305143', 'sidebar-ring': '#9de0c2',
                    'chart-1': '#17634b', brand: '#17634b', 'brand-foreground': '#ffffff',
                },
                dark: {
                    background: '#111e1a', foreground: '#e4eee8',
                    card: '#192a23', 'card-foreground': '#e4eee8',
                    popover: '#192a23', 'popover-foreground': '#e4eee8',
                    primary: '#8dd8b9', 'primary-foreground': '#10251b',
                    secondary: '#263d32', 'secondary-foreground': '#d5e8dc',
                    muted: '#21372c', 'muted-foreground': '#adc2b5',
                    accent: '#2b4839', 'accent-foreground': '#e4eee8',
                    border: '#365044', input: '#405c4d', ring: '#8dd8b9',
                    sidebar: '#0c1713', 'sidebar-foreground': '#d7e8dd',
                    'sidebar-primary': '#8dd8b9', 'sidebar-primary-foreground': '#10251b',
                    'sidebar-accent': '#244b3c', 'sidebar-accent-foreground': '#ffffff',
                    'sidebar-border': '#2b4437', 'sidebar-ring': '#8dd8b9',
                    'chart-1': '#8dd8b9', brand: '#8dd8b9', 'brand-foreground': '#10251b',
                },
                additionalStylesheets: [resolve(__dirname, 'src/plugins/multivendor/dashboard/administration.css')],
            },
        }),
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
                    '<script type="module">import "/dist/bundle/dashboard.css"; import "/src/app/styles.css"; import "/dist/bundle/main.js";</script>',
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
