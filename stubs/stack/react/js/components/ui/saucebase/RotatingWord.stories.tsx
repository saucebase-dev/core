import preview from '@/.storybook/preview';
import { expect, waitFor } from 'storybook/test';
import { RotatingWord } from '.';

const words = ['ship', 'build', 'launch'];

/**
 * One word of a headline, typed: written letter by letter with a cursor after it,
 * kept a while, deleted, and the next word written. Screen readers hear the first
 * word only, and readers who asked for less motion see it stay.
 */
const meta = preview.meta({
    title: 'Site/RotatingWord',
    tags: ['contributor'],
    component: RotatingWord,
    args: { words, seconds: 0.4 },
    decorators: [
        (Story) => (
            <p className="p-6 text-4xl font-semibold">
                What will you <Story /> today?
            </p>
        ),
    ],
});
export default meta;

const shown = (canvasElement: HTMLElement) =>
    canvasElement.querySelector('[aria-hidden="true"]')?.textContent?.trim();

/** The words take turns. Screen readers hear the first one. */
export const Default = meta.story({
    play: async ({ canvas, canvasElement }) => {
        await expect(
            canvas.getByText('ship', { selector: '.sr-only' }),
        ).toBeInTheDocument();
        await waitFor(() => expect(shown(canvasElement)).toBe('build'), {
            timeout: 4000,
        });
    },
});

/** Paused: the word stays whole. */
export const Paused = meta.story({
    args: { paused: true },
    play: async ({ canvasElement }) => {
        await new Promise((done) => setTimeout(done, 1500));

        await expect(shown(canvasElement)).toBe('ship');
    },
});

/** Room kept for the longest word, so the text round it never moves. */
export const Reserved = meta.story({
    args: { reserve: true },
    play: async ({ canvasElement }) => {
        await expect(shown(canvasElement)).toContain('launch');
    },
});
