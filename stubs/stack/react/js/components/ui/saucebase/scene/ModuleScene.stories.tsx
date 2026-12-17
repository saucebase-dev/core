import preview from '@/.storybook/preview';
import { expect } from 'storybook/test';
import { ModuleScene, toModule } from '..';
import { feed } from '../modules.fixture';
import { BASE } from './scene';

const slots = feed.map((item) => {
    const { id, title, icon } = toModule(item, false);

    return { id, name: title, icon };
});

/**
 * The welcome page's hero figure: a hub on a dotted floor with up to eight modules
 * round it, drawn in thin isometric lines, and a light bulb (the user's idea) that
 * floats over the hub, screws itself in and lights up. The base under the pointer
 * rises with its block and its link to the hub runs; with no pointer it walks round
 * the bases by itself. Decorative: screen readers hear one line about it.
 *
 * It draws past its own box on every side, so whoever places it clips and fades it.
 * It stops when out of view, when `paused`, and for readers who asked for less motion.
 */
const meta = preview.meta({
    title: 'Site/ModuleScene',
    tags: ['contributor'],
    component: ModuleScene,
    args: { slots, testId: 'scene' },
    decorators: [
        (Story) => (
            <div className="w-[40rem] max-w-full p-6">
                <Story />
            </div>
        ),
    ],
});
export default meta;

/** Eight modules round the hub, the bulb floating over it. */
export const Default = meta.story({
    play: async ({ canvas }) => {
        await expect(
            canvas.getByRole('img', { name: /modules round a hub/i }),
        ).toBeVisible();
        for (const slot of slots) {
            await expect(
                canvas.getByTestId(`scene-${slot.id}`),
            ).toBeInTheDocument();
        }
        await expect(canvas.getByTestId('scene-bulb')).toBeInTheDocument();
    },
});

/** An app with fewer modules: only their places are built. */
export const FewModules = meta.story({
    args: { slots: slots.slice(0, 3) },
    play: async ({ canvas }) => {
        await expect(
            canvas.getByTestId(`scene-${slots[0].id}`),
        ).toBeInTheDocument();
        await expect(canvas.queryByTestId(`scene-${slots[3].id}`)).toBeNull();
    },
});

/** Paused: the bulb and the walk round the bases hold where they are. */
export const Paused = meta.story({
    args: { paused: true },
    play: async ({ canvas }) => {
        const bulb = canvas.getByTestId('scene-bulb');
        const travel = bulb
            .getAnimations()
            .find((animation) => animation instanceof CSSAnimation);

        await expect(travel?.playState ?? 'paused').toBe('paused');
        await expect(
            canvas.getByRole('img', { name: /modules round a hub/i }),
        ).not.toHaveAttribute('data-active');
    },
});

/** The lit bulb casts a faint warm light round the hub; the boxes' shadows are deeper on a dark page. */
export const LightCast = meta.story({
    play: async ({ canvas }) => {
        const scene = canvas.getByTestId('scene');
        await expect(scene.querySelector('[data-light]')).not.toBeNull();

        const root = document.documentElement;
        const wasDark = root.classList.contains('dark');
        const shade = () =>
            parseFloat(
                getComputedStyle(scene).getPropertyValue('--scene-shade'),
            );
        root.classList.remove('dark');
        const light = shade();
        root.classList.add('dark');
        const dark = shade();
        root.classList.toggle('dark', wasDark);

        await expect(dark).toBeGreaterThan(light);
    },
});

/** Each module's name, uppercase and readable, fits its footprint: a long one is cut short with "…". */
export const NamesFit = meta.story({
    play: async ({ canvas }) => {
        const names = [...canvas.getByTestId('scene').querySelectorAll('text')];
        await expect(names).toHaveLength(slots.length);

        for (const name of names) {
            await expect(getComputedStyle(name).textTransform).toBe(
                'uppercase',
            );
            await expect(
                parseFloat(getComputedStyle(name).fontSize),
            ).toBeGreaterThanOrEqual(4.5);
            // In floor units, as the footprint: its width less a margin each side.
            await expect(name.getBBox().width).toBeLessThanOrEqual(
                BASE.hx * 2 - 4,
            );
        }

        const shown = names.map((name) => name.textContent?.trim());
        await expect(shown).toContain('Coming…');
        await expect(shown).toContain('Announc…');
    },
});
