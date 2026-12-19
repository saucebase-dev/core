import { navigation, user } from '@/.storybook/page';
import preview from '@/.storybook/preview';
import { expect, waitFor, within } from 'storybook/test';
import AppLayout from './AppLayout.vue';

/**
 * The signed-in app's frame: the sidebar, a header with the sidebar trigger and the
 * breadcrumbs, and the page. Modules add to it through the `dashboard::*` positions.
 *
 * Breadcrumbs come from the server (the `breadcrumbs` page prop) unless the page passes
 * its own; without either, the `title` stands in.
 */
const meta = preview.meta({
    title: 'Layout/AppLayout',
    component: AppLayout,
    // Slots the story fills itself: their controls would do nothing.
    argTypes: {
        header: { control: false },
        default: { control: false },
    },
    parameters: {
        // Its stories differ only in page props, which one docs page shares.
        docs: { story: { inline: false, iframeHeight: '480px' } },
        layout: 'fullscreen',
        inertia: { navigation, auth: { user } },
    },
    args: { title: 'Dashboard' },
    render: (args) => ({
        components: { AppLayout },
        setup: () => ({ args }),
        template: `
            <AppLayout v-bind="args">
                <div class="p-6">
                    <div class="bg-muted text-muted-foreground flex min-h-64 items-center justify-center rounded-lg border-2 border-dashed text-sm">Page content</div>
                </div>
            </AppLayout>`,
    }),
});
export default meta;

const sidebarWidth = (canvasElement: HTMLElement) =>
    getComputedStyle(
        canvasElement.querySelector('[data-slot="sidebar-wrapper"]')!,
    )
        .getPropertyValue('--sidebar-width')
        .trim();

/**
 * A page with only a title: it shows as the one breadcrumb. The sidebar keeps its
 * width: no handle, and a width saved on a resizable page does not apply here.
 */
export const Default = meta.story({
    beforeEach: () => {
        localStorage.setItem('sidebar:width', '400');
        return () => localStorage.removeItem('sidebar:width');
    },
    play: async ({ canvas, canvasElement }) => {
        // In the breadcrumb: the sidebar has a Dashboard link too.
        await expect(
            within(
                canvas.getByRole('navigation', { name: /breadcrumb/i }),
            ).getByText('Dashboard'),
        ).toBeVisible();
        await expect(
            canvas.queryByRole('separator', { name: 'Resize sidebar' }),
        ).toBeNull();
        await expect(sidebarWidth(canvasElement)).toBe('16rem');
        // The page fades in.
        await waitFor(() =>
            expect(canvas.getByText('Page content')).toBeVisible(),
        );
    },
});

/** A nested page: the trail back up, as links. */
export const WithBreadcrumbs = meta.story({
    args: {
        breadcrumbs: [
            { title: 'Settings', url: '/settings' },
            { title: 'Profile' },
        ],
    },
    play: async ({ canvas }) => {
        await expect(
            canvas.getByRole('link', { name: 'Settings' }),
        ).toBeVisible();
        await expect(canvas.getByText('Profile')).toBeVisible();
    },
});

/**
 * `resizable`: the sidebar's edge drags (or takes the arrow keys) between 224 and 448px,
 * kept across visits; a double click resets it. For a page whose sidebar holds long
 * items, like a chat list.
 */
export const Resizable = meta.story({
    args: { resizable: true },
    beforeEach: () => {
        localStorage.removeItem('sidebar:width');
        return () => localStorage.removeItem('sidebar:width');
    },
    play: async ({ canvas, canvasElement, userEvent }) => {
        const handle = canvas.getByRole('separator', {
            name: 'Resize sidebar',
        });
        await expect(sidebarWidth(canvasElement)).toBe('16rem');

        handle.focus();
        await userEvent.keyboard('{ArrowRight}');
        await waitFor(() => expect(sidebarWidth(canvasElement)).toBe('272px'));

        await userEvent.dblClick(handle);
        await waitFor(() => expect(sidebarWidth(canvasElement)).toBe('16rem'));

        // Dragged by the primary button: the sidebar follows the pointer.
        const middle = handle.getBoundingClientRect().y + 100;
        await userEvent.pointer([
            {
                keys: '[MouseLeft>]',
                target: handle,
                coords: { clientX: 256, clientY: middle },
            },
            { target: handle, coords: { clientX: 336, clientY: middle } },
            { keys: '[/MouseLeft]', target: handle },
        ]);
        await waitFor(() => expect(sidebarWidth(canvasElement)).toBe('336px'));

        // Not by the right one: its context menu can swallow the release.
        await userEvent.dblClick(handle);
        await userEvent.pointer([
            {
                keys: '[MouseRight>]',
                target: handle,
                coords: { clientX: 256, clientY: middle },
            },
            { target: handle, coords: { clientX: 336, clientY: middle } },
            { keys: '[/MouseRight]', target: handle },
        ]);
        await expect(sidebarWidth(canvasElement)).toBe('16rem');
    },
});

/** A width saved by an older build, or edited by hand, still lands within 224–448px. */
export const ResizableSavedTooWide = meta.story({
    args: { resizable: true },
    beforeEach: () => {
        localStorage.setItem('sidebar:width', '9999');
        return () => localStorage.removeItem('sidebar:width');
    },
    play: async ({ canvasElement }) => {
        await waitFor(() => expect(sidebarWidth(canvasElement)).toBe('448px'));
    },
});

/**
 * `collapseSidebar`: the page opens with the sidebar collapsed to its icons, for a page with
 * a panel of its own (a chat list). The trigger still opens it; neither is saved, so other
 * pages keep the reader's choice.
 */
export const CollapsedSidebar = meta.story({
    args: { collapseSidebar: true },
    beforeEach: () => {
        localStorage.setItem('sidebar:state', 'true');
        return () => localStorage.removeItem('sidebar:state');
    },
    play: async ({ canvas, canvasElement, userEvent }) => {
        const sidebar = () =>
            canvasElement.querySelector('[data-slot="sidebar"][data-state]')!;
        await waitFor(() =>
            expect(sidebar().getAttribute('data-state')).toBe('collapsed'),
        );

        await userEvent.click(
            canvas.getByRole('button', { name: 'Toggle Sidebar' }),
        );
        await waitFor(() =>
            expect(sidebar().getAttribute('data-state')).toBe('expanded'),
        );
        await expect(localStorage.getItem('sidebar:state')).toBe('true');
    },
});
