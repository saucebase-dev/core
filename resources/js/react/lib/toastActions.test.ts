import { beforeEach, describe, expect, it, vi } from 'vitest';

const { toast } = vi.hoisted(() => {
    const toast = Object.assign(vi.fn(), {
        success: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
        warning: vi.fn(),
        loading: vi.fn(),
    });

    return { toast };
});

const { listeners, off, visit } = vi.hoisted(() => ({
    listeners: {} as Record<string, (event: unknown) => void>,
    off: vi.fn(),
    visit: vi.fn(),
}));

vi.mock('sonner', () => ({ toast }));
vi.mock('@inertiajs/react', () => ({
    router: {
        on: (event: string, listener: (event: unknown) => void) => {
            listeners[event] = listener;
            return off;
        },
        visit,
    },
}));

import { listenForToasts, showToast } from './toastActions';

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('route', (name: string) => `/${name}`);
});

describe('showToast', () => {
    it('shows the flashed toast with its type and options', () => {
        showToast({
            message: 'Saved',
            type: 'success',
            description: 'All good',
            duration: 3000,
        });

        expect(toast.success).toHaveBeenCalledWith('Saved', {
            description: 'All good',
            duration: 3000,
            position: undefined,
        });
    });

    it('uses the matching toast for every type', () => {
        for (const type of ['error', 'info', 'warning', 'loading'] as const) {
            showToast({ message: 'Hi', type });

            expect(toast[type]).toHaveBeenCalledTimes(1);
        }

        showToast({ message: 'Hi', type: 'default' });
        expect(toast).toHaveBeenCalledTimes(1);
    });

    it('shows nothing for a toast without a message', () => {
        showToast({ message: '', type: 'success' });

        expect(toast).not.toHaveBeenCalled();
        expect(toast.success).not.toHaveBeenCalled();
    });

    it('maps the toast action to a visit of its route, URL or external URL', () => {
        const location = { href: '' };
        vi.stubGlobal('window', { location });

        const click = (action: Saucebase.Core.Data.ToastActionData) => {
            showToast({ message: 'Hi', type: 'success', action });
            const options = toast.success.mock.lastCall?.[1];
            expect(options.action.label).toBe('Open');
            options.action.onClick();
        };

        click({ label: 'Open', onClick: 'dashboard' });
        expect(visit).toHaveBeenLastCalledWith('/dashboard');

        click({ label: 'Open', type: 'url', onClick: '/billing' });
        expect(visit).toHaveBeenLastCalledWith('/billing');

        click({
            label: 'Open',
            type: 'external_url',
            onClick: 'https://x.test',
        });
        expect(location.href).toBe('https://x.test');
    });
});

describe('listenForToasts', () => {
    it('shows toasts flashed on an Inertia visit and shared on a full load', () => {
        listenForToasts();

        listeners.flash({
            detail: {
                flash: { toast: { message: 'Flashed', type: 'success' } },
            },
        });
        expect(toast.success).toHaveBeenCalledWith(
            'Flashed',
            expect.anything(),
        );

        listeners.navigate({
            detail: {
                page: { props: { toast: { message: 'Shared', type: 'info' } } },
            },
        });
        expect(toast.info).toHaveBeenCalledWith('Shared', expect.anything());

        listeners.flash({ detail: { flash: {} } });
        listeners.navigate({ detail: { page: { props: {} } } });
        expect(toast.success).toHaveBeenCalledTimes(1);
        expect(toast.info).toHaveBeenCalledTimes(1);
    });

    it('removes both listeners when stopped', () => {
        listenForToasts()();

        expect(off).toHaveBeenCalledTimes(2);
    });
});
