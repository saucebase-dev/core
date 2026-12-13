import react from '@vitejs/plugin-react';
import Icons from 'unplugin-icons/vite';
import type { PluginOption } from 'vite';
import { collectModuleLangPaths } from '../modules.ts';
import { saucebase as core } from '../vite.ts';

/**
 * The Saucebase build for a React app: `plugins: [saucebase()]`.
 */
export async function saucebase(): Promise<PluginOption[]> {
    return [
        core({
            framework: 'react',
            entry: 'resources/js/app.tsx',
            requires: {
                react: '19.0.0',
                '@inertiajs/react': '3.0.0',
                '@inertiaui/modal-react': '3.0.0',
                'laravel-vue-i18n': '2.0.0',
                sonner: '2.0.0',
            },
        }),
        react(),
        Icons({ compiler: 'jsx', jsx: 'react' }),
        await phpTranslations(),
    ];
}

/**
 * Writes `lang/php_<locale>.json` from the app's, Laravel's and the modules' `lang/*.php`,
 * which i18n/index.tsx reads. The converter is laravel-vue-i18n's, the one the Vue build
 * uses; it needs no Vue. An app made before it was in the React stack builds without it,
 * and `requires` above warns.
 */
async function phpTranslations(): Promise<PluginOption> {
    try {
        const { default: i18n } = await import('laravel-vue-i18n/vite');

        return i18n({ additionalLangPaths: await collectModuleLangPaths() });
    } catch {
        return null;
    }
}
