import preview from '@/.storybook/preview';
import { expect, waitFor } from 'storybook/test';
import { ModuleScreenshots } from '.';
import { screenshots } from './modules.fixture';

/**
 * A module's screenshots, one at a time: swipe or scroll sideways, or use Previous and
 * Next. Each shows in the app's theme, with its caption on it and where it is in the set.
 */
const meta = preview.meta({
    title: 'Site/ModuleScreenshots',
    tags: ['contributor'],
    component: ModuleScreenshots,
    args: { title: 'Blog', screenshots: screenshots('Blog') },
});
export default meta;

/** Several screenshots: Next moves on, Previous is off at the first. */
export const Default = meta.story({
    play: async ({ canvas, userEvent }) => {
        await expect(canvas.getByText('1 / 3')).toBeVisible();
        await expect(canvas.getByText('The list')).toBeVisible();
        await expect(
            canvas.getByRole('button', { name: 'Previous screenshot' }),
        ).toBeDisabled();

        await userEvent.click(
            canvas.getByRole('button', { name: 'Next screenshot' }),
        );

        await waitFor(() => expect(canvas.getByText('2 / 3')).toBeVisible());
        await expect(canvas.getByText('One item')).toBeVisible();
        await expect(
            canvas.getByRole('button', { name: 'Previous screenshot' }),
        ).toBeEnabled();
    },
});

/** Each caption sits on its own screenshot, so it slides in with it. */
export const CaptionOnImage = meta.story({
    play: async ({ canvas }) => {
        const caption = canvas.getByText('One item');
        await expect(caption.tagName).toBe('FIGCAPTION');
        await expect(caption.closest('figure')).toHaveAttribute(
            'aria-label',
            '2 / 3',
        );
    },
});

/** Previous and Next sit on the screenshot's sides, as in shadcn's carousel. */
export const ArrowsOnImage = meta.story({
    play: async ({ canvas }) => {
        const image = canvas
            .getByRole('img', { name: 'The list' })
            .getBoundingClientRect();
        for (const name of ['Previous screenshot', 'Next screenshot']) {
            const arrow = canvas
                .getByRole('button', { name })
                .getBoundingClientRect();
            await expect(arrow.top).toBeGreaterThan(image.top);
            await expect(arrow.bottom).toBeLessThan(image.bottom);
            await expect(arrow.left).toBeGreaterThan(image.left);
            await expect(arrow.right).toBeLessThan(image.right);
        }
    },
});

/** One screenshot: nothing to move between, so no buttons and no count. */
export const Single = meta.story({
    args: { screenshots: screenshots('Blog').slice(0, 1) },
    play: async ({ canvas }) => {
        await expect(
            canvas.getByRole('img', { name: 'The list' }),
        ).toBeInTheDocument();
        await expect(
            canvas.queryByRole('button', { name: 'Next screenshot' }),
        ).toBeNull();
        await expect(canvas.queryByText('1 / 1')).toBeNull();
    },
});
