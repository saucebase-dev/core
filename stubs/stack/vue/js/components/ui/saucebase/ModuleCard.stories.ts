import preview from '@/.storybook/preview';
import { expect, fn } from 'storybook/test';
import { ModuleCard, modules } from '.';

const [custom, auth, , , , themes, , tenancy] = modules;

/**
 * One module on the welcome page's showcase: its icon in the module's colour, name, a
 * short description, and a badge (new, soon, added). Cards drop in one after another,
 * by `index`. A click selects the module, which opens Site/ModuleModal.
 *
 * A module without docs yet (`href: null`) is dimmed and dashed.
 */
const meta = preview.meta({
    title: 'Site/ModuleCard',
    tags: ['contributor'],
    component: ModuleCard,
    args: { module: auth, index: 0 },
    decorators: [() => ({ template: '<div class="w-56 p-6"><story /></div>' })],
});
export default meta;

/** An available module. Clicking it selects it. */
export const Available = meta.story({
    // The spy here only: in the meta's args it would leave every snippet incomplete.
    args: { onSelect: fn() },
    play: async ({ args, canvas, userEvent }) => {
        await userEvent.click(canvas.getByRole('button', { name: 'Auth' }));

        await expect(args.onSelect).toHaveBeenCalledWith(auth);
    },
});

/** A new module, with its badge. */
export const New = meta.story({ args: { module: themes } });

/** A new module, in the dark theme: the badge's colours are fixed, so they pass in any theme. */
export const NewDark = meta.story({
    args: { module: themes },
    globals: { theme: 'dark' },
});

/**
 * Coming soon: no docs yet. Dashed, with a dimmed icon and a muted name, but its text
 * stays readable: only the icon is faded, never the words.
 */
export const ComingSoon = meta.story({
    args: { module: tenancy },
    play: async ({ canvas }) => {
        const card = canvas.getByTestId('module-card-tenancy');
        await expect(getComputedStyle(card).opacity).toBe('1');
    },
});

/** Coming soon, in the dark theme. */
export const ComingSoonDark = meta.story({
    args: { module: tenancy },
    globals: { theme: 'dark' },
});

/** The card that invites the user to build their own module. */
export const YourModule = meta.story({ args: { module: custom } });
