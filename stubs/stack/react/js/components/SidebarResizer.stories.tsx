import preview from '@/.storybook/preview';
import { useState, type CSSProperties } from 'react';
import { expect, waitFor } from 'storybook/test';
import { SidebarResizer } from './SidebarResizer';

/**
 * A sidebar's draggable edge: drag it, or use the arrow keys, between 224 and 448px; a
 * double click resets it. AppLayout renders it for the app sidebar (`resizable`), where it
 * is fixed to the window. `contained` puts it on a panel inside the page instead: it sits
 * on the panel's edge and measures from the panel's left.
 */
const meta = preview.meta({
    title: 'App/SidebarResizer',
    component: SidebarResizer,
    parameters: { layout: 'fullscreen' },
});
export default meta;

function Panel() {
    const [width, setWidth] = useState<number | null>(null);
    const [resizing, setResizing] = useState(false);

    return (
        <div
            className="relative ml-[200px] h-72"
            style={
                {
                    '--sidebar-width': width ? `${width}px` : '16rem',
                } as CSSProperties
            }
        >
            <div
                className="bg-muted h-full w-(--sidebar-width) rounded-md"
                data-testid="panel"
            />
            <SidebarResizer
                width={width}
                onWidthChange={setWidth}
                resizing={resizing}
                onResizingChange={setResizing}
                contained
            />
        </div>
    );
}

/** On a panel 200px in from the window's edge: the drag sets the panel's own width. */
export const Contained = meta.story({
    render: () => <Panel />,
    play: async ({ canvas, userEvent }) => {
        const handle = canvas.getByRole('separator', {
            name: 'Resize sidebar',
        });
        const panel = canvas.getByTestId('panel');
        const start = panel.getBoundingClientRect();
        const box = handle.getBoundingClientRect();

        // Positioned in the panel: a fixed handle is placed by the window, measured from its left.
        await expect(getComputedStyle(handle).position).toBe('absolute');
        // On the panel's edge, not 256px from the window's.
        await expect(
            Math.abs(box.left + box.width / 2 - start.right),
        ).toBeLessThanOrEqual(2);

        const y = box.top + box.height / 2;
        await userEvent.pointer([
            {
                keys: '[MouseLeft>]',
                target: handle,
                coords: { clientX: start.right, clientY: y },
            },
            {
                target: handle,
                coords: { clientX: start.right + 80, clientY: y },
            },
            { keys: '[/MouseLeft]', target: handle },
        ]);
        await waitFor(() =>
            expect(panel.getBoundingClientRect().width).toBe(336),
        );
    },
});
