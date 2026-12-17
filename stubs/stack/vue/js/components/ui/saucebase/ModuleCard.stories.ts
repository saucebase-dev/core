import preview from '@/.storybook/preview';
import { expect, fn, waitFor } from 'storybook/test';
import { customModule, ModuleCard, toModule } from '.';
import { feed } from './modules.fixture';

const auth = toModule(feed[0], false);

/**
 * One module on the welcome page: its icon, name, tagline, and a badge when the app
 * already has it. Cards fade in one after another, by `index`. A click selects the
 * module, which opens Site/ModuleModal.
 */
const meta = preview.meta({
    title: 'Site/ModuleCard',
    tags: ['contributor'],
    component: ModuleCard,
    args: { module: auth, index: 0 },
    decorators: [() => ({ template: '<div class="w-72 p-6"><story /></div>' })],
});
export default meta;

/** A module to add. Clicking it selects it. */
export const Available = meta.story({
    // The spy here only: in the meta's args it would leave every snippet incomplete.
    args: { onSelect: fn() },
    play: async ({ args, canvas, userEvent }) => {
        await userEvent.click(canvas.getByRole('button', { name: 'Auth' }));

        await expect(args.onSelect).toHaveBeenCalledWith(auth);
    },
});

/** A module the app already has. */
export const Added = meta.story({
    args: { module: toModule(feed[2], true) },
    play: async ({ canvas }) => {
        // Cards fade in.
        await waitFor(() => expect(canvas.getByText('Added')).toBeVisible());
    },
});

/** The card that invites the user to build their own module. */
export const YourModule = meta.story({
    args: { module: customModule() },
    play: async ({ canvas }) => {
        await waitFor(() =>
            expect(canvas.getByText('FOCUS HERE')).toBeVisible(),
        );
    },
});
