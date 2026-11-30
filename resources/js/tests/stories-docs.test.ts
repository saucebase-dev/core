import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const STACKS = path.resolve(import.meta.dirname, '../../../stubs/stack');

describe.each([
    ['vue', 'ts'],
    ['react', 'tsx'],
])('%s Storybook', (stack, ext) => {
    const PREVIEW = path.join(STACKS, stack, `js/.storybook/preview.${ext}`);

    // Storybook reads the preview's tags without running it, and only from
    // `const preview = definePreview({...}); export default preview;`. Any other
    // export hides them, and every component silently loses its docs page.
    it('gives every component a docs page', () => {
        const source = fs.readFileSync(PREVIEW, 'utf8');

        expect(source).toMatch(/tags:\s*\['autodocs'\]/);
        expect(source).not.toMatch(/export (const|\{)/);
    });

    // Server docgen finds components by their real path. In a contributor checkout that
    // is saucebase/core, outside the app's tsconfig: no props table, and "Show code"
    // shows the story's source. There, the builder's docgen reads them instead.
    it('documents components in a contributor checkout too', () => {
        const source = fs.readFileSync(
            path.resolve(path.dirname(PREVIEW), 'main.ts'),
            'utf8',
        );

        // Installed apps, and contributor checkouts whose `saucebase stack --dev` wrote
        // core a tsconfig (js/tsconfig.json): there server docgen reaches the components.
        expect(source).toContain("fs.existsSync('resources/js/.storybook')");
        expect(source).toContain(
            "fs.existsSync(path.resolve(import.meta.dirname, '../tsconfig.json'))",
        );
        // vue-docgen-api, the builder's default, can't follow imported prop types
        // (SidebarProps): their controls would be JSON boxes, or missing.
        if (stack === 'vue') {
            expect(source).toContain("docgen: 'vue-component-meta'");
        }
    });

    // A full-width story (Header, Footer, layouts) renders in a frame as wide as the docs
    // column. Storybook's 1000px column is under `lg` (1024px): every one of them would
    // show its phone layout.
    it('gives docs pages room for the desktop layout', () => {
        const head = fs.readFileSync(
            path.resolve(path.dirname(PREVIEW), 'preview-head.html'),
            'utf8',
        );
        const width = Number(
            /\.sbdocs\.sbdocs-content\s*\{[^}]*max-width:\s*(\d+)px/.exec(
                head,
            )?.[1],
        );

        expect(width).toBeGreaterThan(1024 + 100);
    });

    // In a contributor checkout `saucebase stack --dev` links node_modules beside the
    // stories, where `../**/*.stories.ts` finds Storybook's own template stories.
    it('runs no story tests from node_modules', () => {
        const source = fs.readFileSync(
            path.resolve(path.dirname(PREVIEW), '../vitest.config.ts'),
            'utf8',
        );

        expect(source).toContain("exclude: ['**/node_modules/**']");
    });

    // Stories of the welcome page's parts are for Saucebase's own team. Contributor mode
    // comes from saucebase.json, never from core being symlinked: a contributor checkout
    // can run a released core.
    it('shows contributor-only stories in contributor mode alone', () => {
        const dir = path.dirname(PREVIEW);
        const main = fs.readFileSync(path.resolve(dir, 'main.ts'), 'utf8');

        expect(main).toContain('readSettings(process.cwd())');
        expect(main).toMatch(
            /contributor:\s*\{\s*hideFromSidebar:\s*!contributor\s*\}/,
        );
        expect(main).not.toMatch(/isSymbolicLink/);

        for (const name of ['ModuleCard', 'ModuleModal']) {
            const story = fs.readFileSync(
                path.resolve(
                    dir,
                    `../components/ui/saucebase/${name}.stories.${ext}`,
                ),
                'utf8',
            );
            expect(story).toMatch(/tags:\s*\['contributor'\]/);
        }
    });
});

// The toolbar's theme reaches a story through withThemeByClassName, a decorator: docs
// pages without stories (the design system's) never ran it and stayed light. A docs
// container, React like every docs page, follows the toolbar instead: one file for both.
it('gives every docs page the toolbar theme', () => {
    const file = (stack: string, name: string) =>
        fs.readFileSync(path.join(STACKS, stack, 'js/.storybook', name), 'utf8');
    const container = file('vue', 'docs-theme.ts');

    expect(file('react', 'docs-theme.ts')).toBe(container);
    expect(container).toContain('GLOBALS_UPDATED');
    expect(container).toMatch(/classList\.toggle\('dark'/);
    expect(container).toMatch(/base: 'dark'/);
    for (const preview of [file('vue', 'preview.ts'), file('react', 'preview.tsx')]) {
        expect(preview).toContain("from './docs-theme'");
        expect(preview).toMatch(/container:\s*DocsThemeContainer/);
    }
});

// The design-system pages are MDX, rendered by Storybook's React whatever the stack: one
// page, kept the same in both.
it('has the same design-system pages in both stacks', () => {
    const dir = (stack: string) =>
        path.join(STACKS, stack, 'js/.storybook/design-system');
    const files = fs.readdirSync(dir('vue'));

    expect(fs.readdirSync(dir('react'))).toEqual(files);
    for (const file of files) {
        expect(fs.readFileSync(path.join(dir('react'), file), 'utf8')).toBe(
            fs.readFileSync(path.join(dir('vue'), file), 'utf8'),
        );
    }
});
