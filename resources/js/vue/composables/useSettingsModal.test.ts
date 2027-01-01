import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('vue', () => ({
    computed: (get: () => unknown) => ({
        get value() {
            return get();
        },
    }),
    ref: (value: unknown) => ({ value }),
    watch: vi.fn(),
    onMounted: vi.fn(),
}));
vi.mock('@inertiaui/modal-vue', () => ({ visitModal: vi.fn() }));

type HashChange = { oldURL: string; newURL: string };

const location = { hash: '', pathname: '/dashboard', search: '?tab=1' };
const replaceState = vi.fn((_state: unknown, _title: string, url: string) => {
    location.hash = url.includes('#') ? url.slice(url.indexOf('#')) : '';
});

const windowListeners: Record<string, (event: HashChange) => void> = {};
const routerListeners: Record<string, () => void> = {};

vi.mock('@inertiajs/vue3', () => ({
    router: {
        on: (event: string, listener: () => void) => {
            routerListeners[event] = listener;
        },
    },
}));

vi.stubGlobal('window', {
    location,
    history: { state: { id: 1 }, replaceState },
    addEventListener: (
        event: string,
        listener: (event: HashChange) => void,
    ) => {
        windowListeners[event] = listener;
    },
});

/** What the browser does, a moment after the fragment changed from one to the other. */
function announce(hash = location.hash, from = ''): void {
    windowListeners.hashchange({
        oldURL: `https://app.test/dashboard${from}`,
        newURL: `https://app.test/dashboard${hash}`,
    });
}

const { useSettingsModal } = await import('./useSettingsModal');

beforeEach(() => {
    location.hash = '';
    announce();
    replaceState.mockClear();
});

describe('useSettingsModal', () => {
    it('restores a section an Inertia visit dropped, without a history entry', () => {
        location.hash = '#settings/profile';
        announce();

        location.hash = '';
        useSettingsModal().restore('profile');

        expect(replaceState).toHaveBeenCalledWith(
            { id: 1 },
            '',
            '/dashboard?tab=1#settings/profile',
        );
    });

    it('stays closed when a save lands after settings were closed', () => {
        location.hash = '#settings/profile';
        announce();
        useSettingsModal().close();
        replaceState.mockClear();

        useSettingsModal().restore('profile');

        expect(replaceState).not.toHaveBeenCalled();
        expect(useSettingsModal().isOpen.value).toBe(false);
    });

    it('stays closed when a section change is announced after closing', () => {
        location.hash = '#settings/profile';
        announce();
        useSettingsModal().open('billing');
        useSettingsModal().close();

        announce('#settings/billing', '#settings/profile');

        expect(useSettingsModal().isOpen.value).toBe(false);
        expect(location.hash).toBe('');
    });

    it('stays closed when opened and closed before the browser announces it', () => {
        useSettingsModal().open('profile');
        useSettingsModal().close();
        announce('#settings/profile');

        expect(useSettingsModal().isOpen.value).toBe(false);
        expect(location.hash).toBe('');

        // Only that opening: the next one is still put back when Inertia drops it.
        announce('#settings/billing');

        expect(useSettingsModal().isOpen.value).toBe(true);
        expect(location.hash).toBe('#settings/billing');
    });

    it('opens when Inertia drops the fragment before the browser announces it', () => {
        location.hash = '';
        routerListeners.navigate();
        announce('#settings/profile');

        expect(useSettingsModal().isOpen.value).toBe(true);
        expect(useSettingsModal().section.value).toBe('profile');
        expect(location.hash).toBe('#settings/profile');
    });
});
