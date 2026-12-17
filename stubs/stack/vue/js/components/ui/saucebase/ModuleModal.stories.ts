import preview from '@/.storybook/preview';
import { expect, fn, screen, waitFor } from 'storybook/test';
import { customModule, ModuleModal, toModule } from '.';
import { feed } from './modules.fixture';

const blog = toModule(feed[2], false);

/**
 * A module's details over the welcome page: its tagline, features, the commands that
 * install it, one field each to copy, and links to its docs and its page on
 * saucebase.dev. Opens when a Site/ModuleCard is selected; Escape, the overlay and the
 * close button close it.
 */
const meta = preview.meta({
    title: 'Site/ModuleModal',
    tags: ['contributor'],
    component: ModuleModal,
    // Slots the story fills itself: their controls would do nothing.
    argTypes: {
        before: { control: false },
    },
    parameters: {
        // It covers the page, so each story gets its own frame.
        docs: { story: { inline: false, iframeHeight: '640px' } },
        layout: 'fullscreen',
    },
    args: { selectedMod: blog },
});
export default meta;

/** A module to add: each command in its own field, then its docs and its page. */
export const Default = meta.story({
    // The spy here only: in the meta's args it would leave every snippet incomplete.
    args: { onClose: fn() },
    play: async ({ args, userEvent }) => {
        const dialog = await screen.findByRole('dialog', { name: 'Blog' });

        // It fades in.
        await waitFor(() => expect(dialog).toBeVisible());
        // Four features: all of them, one a row, with nothing to expand.
        await expect(
            screen
                .getAllByRole('listitem')
                .filter((item) => item.closest('[aria-label="Features"]')),
        ).toHaveLength(4);
        await expect(
            screen.queryByRole('button', { name: /see all/i }),
        ).toBeNull();
        await expect(
            screen.getByTestId('module-install-command-0'),
        ).toHaveValue('php artisan saucebase:module-install blog');
        await expect(
            screen.getByTestId('module-install-command-1'),
        ).toHaveValue('npm install && npm run build');
        // Each field is named, so a screen reader says which command it holds.
        await expect(
            screen.getByRole('textbox', { name: 'Command 2 of 2' }),
        ).toHaveValue('npm install && npm run build');
        await expect(
            screen.getByRole('link', { name: /documentation/i }),
        ).toHaveAttribute('href', 'https://docs.saucebase.dev/modules/blog/');
        await expect(
            screen.getByRole('link', { name: /saucebase\.dev/i }),
        ).toHaveAttribute(
            'href',
            'https://saucebase.dev/modules/saucebase/blog',
        );

        await userEvent.click(screen.getByRole('button', { name: 'Close' }));

        await expect(args.onClose).toHaveBeenCalled();
    },
});

/** A module the app already has: the commands that update it instead. */
export const Installed = meta.story({
    args: { selectedMod: toModule(feed[2], true) },
    play: async () => {
        await expect(await screen.findByText('Installed')).toBeInTheDocument();
        await expect(
            screen.getByText('Update it in your app'),
        ).toBeInTheDocument();
        await expect(
            screen.getByTestId('module-install-command-0'),
        ).toHaveValue('composer update saucebase/blog');
        await expect(
            screen.getByTestId('module-install-command-1'),
        ).toHaveValue('php artisan saucebase:module-setup blog');
        await expect(
            screen.getByRole('textbox', { name: 'Command 3 of 3' }),
        ).toHaveValue('npm install && npm run build');
    },
});

/** More than seven features: the first seven, one a row, and See all for the rest. */
export const ManyFeatures = meta.story({
    args: {
        selectedMod: toModule(
            {
                ...feed[2],
                features: Array.from(
                    { length: 10 },
                    (_, n) => `Feature ${n + 1}`,
                ),
            },
            false,
        ),
    },
    play: async ({ userEvent }) => {
        const features = await screen.findByRole('list', { name: 'Features' });
        await waitFor(() => expect(features).toBeVisible());

        await expect(screen.getByText('Feature 7')).toBeVisible();
        await expect(screen.queryByText('Feature 8')).toBeNull();

        await userEvent.click(
            screen.getByRole('button', { name: 'See all 10 features' }),
        );

        await expect(screen.getByText('Feature 10')).toBeVisible();
        await expect(
            screen.getByRole('button', { name: 'Show fewer' }),
        ).toBeVisible();
    },
});

/** Its screenshots above the features, one at a time. */
export const WithScreenshots = meta.story({
    play: async () => {
        await expect(
            await screen.findByRole('region', { name: 'Screenshots of Blog' }),
        ).toBeInTheDocument();
        await expect(screen.getByText('1 / 3')).toBeInTheDocument();
    },
});

/** Your own module: the command that scaffolds one, and the guide. No page on the site. */
export const YourModule = meta.story({
    args: { selectedMod: customModule() },
    play: async () => {
        await expect(
            await screen.findByTestId('module-install-command-0'),
        ).toHaveValue('php artisan saucebase:recipe MyAmazingModuleIdea');
        await expect(
            screen.queryByRole('link', { name: /saucebase\.dev/i }),
        ).toBeNull();
    },
});
