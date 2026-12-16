import { expect, test } from '@e2e/fixtures';
import { expectInertiaPageDataEmbedded } from './helpers/ssr';

test.describe('Landing page', () => {
    test('responds successfully when navigating to root', async ({ page }) => {
        const response = await page.goto('/');

        expect(response, 'Expected a navigation response').toBeTruthy();
        expect(
            response?.ok(),
            'Expected a successful status code',
        ).toBeTruthy();
    });

    test('Inertia page data is embedded for SSR/SEO', async ({ browser }) => {
        // Create a context with JavaScript disabled to verify SSR data embedding
        const context = await browser.newContext({
            javaScriptEnabled: false,
        });
        const page = await context.newPage();

        await page.goto('/');

        // Verify Inertia page data is properly embedded
        // (Search engines can execute this data, even though browsers without JS can't)
        await expectInertiaPageDataEmbedded(page);

        await context.close();
    });
});

// The public catalog (https://catalog.saucebase.dev/v1.json), answered here so no test waits on it.
const item = (
    slug: string,
    title: string,
    extra: Record<string, unknown> = {},
) => ({
    type: 'module',
    package: `saucebase/${slug}`,
    publisher: 'saucebase',
    slug,
    access: 'public',
    title,
    tagline: `The ${slug} module.`,
    icon: 'newspaper',
    frameworks: ['vue', 'react'],
    features: ['One', 'Two'],
    requires: [],
    docs: `https://docs.saucebase.dev/modules/${slug}/`,
    url: `https://saucebase.dev/modules/saucebase/${slug}`,
    screenshots: [],
    ...extra,
});
const catalog = {
    $schema: 'https://catalog.saucebase.dev/schema/v1.json',
    items: [
        item('auth', 'Auth', { icon: 'lock-keyhole' }),
        item('blog', 'Blog'),
        // No app has it: it shows the commands that install it.
        item('reports', 'Reports', {
            screenshots: ['The list', 'A report'].map((caption) => ({
                light: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
                dark: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
                caption,
            })),
        }),
        // Not modules, or not installable with one command: the home page skips them.
        item('chat', 'Chat', { type: 'template', icon: null }),
        item('sidebar', 'Sidebar', { type: 'layout' }),
        item('crm', 'CRM', { access: 'private' }),
    ],
};

test.describe('Modules', () => {
    test("lists the catalog's public modules, after your own", async ({
        page,
    }) => {
        await page.route('**/v1.json', (route) =>
            route.fulfill({ json: catalog }),
        );
        await page.goto('/');

        const cards = page.getByTestId('home-modules').locator('[data-card]');
        await expect(cards).toHaveCount(4);
        await expect(cards.nth(0)).toContainText('Your Module');
        await expect(cards.nth(2)).toContainText('The blog module.');
        await expect(page.getByTestId('home-hero-figure-blog')).toBeAttached();
    });

    test('a module opens with the commands that install it', async ({
        page,
    }) => {
        await page.route('**/v1.json', (route) =>
            route.fulfill({ json: catalog }),
        );
        await page.goto('/');

        await page.getByTestId('module-card-reports').click();

        const dialog = page.getByRole('dialog', { name: 'Reports' });
        await expect(
            dialog.getByTestId('module-install-command-0'),
        ).toHaveValue('php artisan saucebase:module-install reports');
        await expect(
            dialog.getByTestId('module-install-command-1'),
        ).toHaveValue('npm install && npm run build');
        // Its screenshots, one at a time.
        const shots = dialog.getByRole('region', {
            name: 'Screenshots of Reports',
        });
        await expect(shots.getByText('1 / 2')).toBeVisible();
        await shots.getByRole('button', { name: 'Next screenshot' }).click();
        await expect(shots.getByText('A report')).toBeVisible();

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
    });

    test('an installed module shows the commands that update it', async ({
        page,
        laravel,
    }) => {
        // A new app has no modules: the page is told it has the blog.
        await laravel.registerBootFunction(
            'Tests\\Support\\InstalledModuleSupport::blog',
        );
        await page.route('**/v1.json', (route) =>
            route.fulfill({ json: catalog }),
        );
        await page.goto('/');

        await page.getByTestId('module-card-blog').click();

        const dialog = page.getByRole('dialog', { name: 'Blog' });
        await expect(dialog.getByText('Installed')).toBeVisible();
        await expect(
            dialog.getByTestId('module-install-command-0'),
        ).toHaveValue('composer update saucebase/blog');
        await expect(
            dialog.getByTestId('module-install-command-1'),
        ).toHaveValue('php artisan saucebase:module-setup blog');
        await expect(
            dialog.getByTestId('module-install-command-2'),
        ).toHaveValue('npm install && npm run build');
    });

    test('without the site, it points to the modules page', async ({
        page,
    }) => {
        await page.route('**/v1.json', (route) => route.abort());
        await page.goto('/');

        await expect(page.getByTestId('home-modules-offline')).toBeVisible();
        await expect(
            page.getByTestId('home-modules-offline').getByRole('link'),
        ).toHaveAttribute('href', 'https://saucebase.dev/modules');
        await expect(page.getByTestId('module-card-custom')).toBeVisible();
    });

    test('an answer that is not a catalog counts as unreachable', async ({
        page,
    }) => {
        await page.route('**/v1.json', (route) =>
            route.fulfill({ json: { modules: [] } }),
        );
        await page.goto('/');

        await expect(page.getByTestId('home-modules-offline')).toBeVisible();
    });
});

test.describe('Hero', () => {
    test('asks what the user will build, with the docs and GitHub one click away', async ({
        page,
    }) => {
        await page.goto('/');

        const hero = page.getByTestId('home-hero');
        await expect(hero.getByRole('heading', { level: 1 })).toContainText(
            'What are you going',
        );
        await expect(page.getByTestId('home-read-docs')).toHaveAttribute(
            'href',
            'https://docs.saucebase.dev/',
        );
        await expect(page.getByTestId('home-view-github')).toBeVisible();
        await expect(page.getByTestId('home-hero-figure')).toBeVisible();
    });

    test('the pause button stops and restarts the animation', async ({
        page,
    }) => {
        await page.goto('/');

        const pause = page.getByTestId('home-hero-pause');
        await expect(pause).toHaveAttribute('aria-pressed', 'false');
        await pause.click();
        await expect(pause).toHaveAttribute('aria-pressed', 'true');
        await pause.click();
        await expect(pause).toHaveAttribute('aria-pressed', 'false');
    });
});
