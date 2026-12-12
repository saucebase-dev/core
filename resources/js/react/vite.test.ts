import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saucebase } from './vite.ts';

// The build plugins are the app's dependencies; here only which ones the preset adds is under test.
vi.mock('@inertiajs/vite', () => ({ default: () => ({ name: 'inertia' }) }));
vi.mock('@tailwindcss/vite', () => ({
    default: () => ({ name: 'tailwindcss' }),
}));
vi.mock('laravel-vite-plugin', () => ({
    default: () => ({ name: 'laravel' }),
}));
vi.mock('@vitejs/plugin-react', () => ({
    default: () => ({ name: 'react' }),
}));
vi.mock('unplugin-icons/vite', () => ({ default: () => ({ name: 'icons' }) }));
const i18n = vi.hoisted(() => vi.fn(() => ({ name: 'i18n' })));
vi.mock('laravel-vue-i18n/vite', () => ({ default: i18n }));

let root: string;

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'saucebase-'));
    vi.spyOn(process, 'cwd').mockReturnValue(root);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.doUnmock('laravel-vue-i18n/vite');
    fs.rmSync(root, { recursive: true, force: true });
});

describe('React saucebase()', () => {
    // The React i18n loader reads lang/php_<locale>.json; only this plugin writes it.
    it("turns the app's and the modules' PHP lang files into php_<locale>.json, as Vue does", async () => {
        fs.mkdirSync(path.join(root, 'modules/billing/lang'), {
            recursive: true,
        });
        fs.writeFileSync(
            path.join(root, 'modules/billing/composer.json'),
            '{}',
        );

        const plugins = (await saucebase()).flat() as any[];

        expect(plugins.some((plugin) => plugin?.name === 'i18n')).toBe(true);
        expect(i18n).toHaveBeenCalledWith({
            additionalLangPaths: [path.join('modules', 'billing', 'lang')],
        });
    });

    it('still builds when the app has not installed laravel-vue-i18n', async () => {
        vi.resetModules();
        vi.doMock('laravel-vue-i18n/vite', () => {
            throw new Error('Cannot find package');
        });
        const { saucebase: fresh } = await import('./vite.ts');

        const plugins = (await fresh()).flat() as any[];

        expect(plugins.some((plugin) => plugin?.name === 'react')).toBe(true);
        expect(plugins.some((plugin) => plugin?.name === 'i18n')).toBe(false);
    });
});
