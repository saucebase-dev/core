import { beforeEach, describe, expect, it, vi } from 'vitest';

// The hooks run once per call here: enough to read and write the fragment.
vi.mock('react', () => ({
    useCallback: (fn: unknown) => fn,
    useMemo: (fn: () => unknown) => fn(),
    useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) =>
        snapshot(),
}));

type HashChange = { oldURL: string; newURL: string };

const location = { hash: '', pathname: '/dashboard', search: '?tab=1' };
const replaceState = vi.fn((_state: unknown, _title: string, url: string) => {
    location.hash = url.includes('#') ? url.slice(url.indexOf('#')) : '';
});

const windowListeners: Record<string, (event: HashChange) => void> = {};
const routerListeners: Record<string, () => void> = {};

vi.mock('@inertiajs/react', () => ({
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

const { settingsHref, useSettingsModal } = await import('./useSettingsModal');

beforeEach(() => {
    location.hash = '';
    announce();
    replaceState.mockClear();
});

describe('settingsHref', () => {
    it('addresses the modal and its sections by fragment', () => {
        expect(settingsHref()).toBe('#settings');
        expect(settingsHref('profile')).toBe('#settings/profile');
    });
});

describe('useSettingsModal', () => {
    it('is closed on any other fragment', () => {
        for (const hash of ['', '#pricing', '#settings-help']) {
            location.hash = hash;
            announce();

            expect(useSettingsModal()).toMatchObject({
                isOpen: false,
                section: null,
            });
        }
    });

    it('reads the section from the fragment', () => {
        location.hash = '#settings';
        announce();
        expect(useSettingsModal()).toMatchObject({
            isOpen: true,
            section: null,
        });

        location.hash = '#settings/billing';
        announce();
        expect(useSettingsModal()).toMatchObject({
            isOpen: true,
            section: 'billing',
        });
    });

    it('keeps its section when a navigation rewrites the fragment unannounced', () => {
        location.hash = '#settings/members';
        announce();

        // A redirect back to the page: Inertia writes the URL it first loaded,
        // fragment included, with `replaceState`, so no `hashchange` fires.
        location.hash = '#settings/profile';
        routerListeners.navigate();

        expect(useSettingsModal().section).toBe('members');
    });

    it('opens by setting the fragment, so the browser fires hashchange', () => {
        useSettingsModal().open('security');

        expect(location.hash).toBe('#settings/security');
        expect(replaceState).not.toHaveBeenCalled();
    });

    it('closes by dropping the fragment and keeping the rest of the URL', () => {
        location.hash = '#settings/profile';

        useSettingsModal().close();

        expect(replaceState).toHaveBeenCalledWith(
            { id: 1 },
            '',
            '/dashboard?tab=1',
        );
    });

    it('does not touch history when closing something that is not open', () => {
        location.hash = '#pricing';

        useSettingsModal().close();

        expect(replaceState).not.toHaveBeenCalled();
    });

    it('restores a section without adding a history entry', () => {
        location.hash = '#settings/profile';
        announce();

        // An Inertia visit wrote its own URL, which has no fragment.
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

        // The settings page refreshes its section after a save, and that answer is late.
        useSettingsModal().restore('profile');

        expect(replaceState).not.toHaveBeenCalled();
        expect(useSettingsModal().isOpen).toBe(false);
    });

    it('stays closed when a section change is announced after closing', () => {
        location.hash = '#settings/profile';
        announce();
        useSettingsModal().open('billing');
        useSettingsModal().close();

        announce('#settings/billing', '#settings/profile');

        expect(useSettingsModal().isOpen).toBe(false);
        expect(location.hash).toBe('');
    });

    it('stays closed when opened and closed before the browser announces it', () => {
        useSettingsModal().open('profile');
        useSettingsModal().close();
        announce('#settings/profile');

        expect(useSettingsModal().isOpen).toBe(false);
        expect(location.hash).toBe('');

        // Only that opening: the next one is still put back when Inertia drops it.
        announce('#settings/billing');

        expect(useSettingsModal().isOpen).toBe(true);
        expect(location.hash).toBe('#settings/billing');
    });

    it('opens when Inertia drops the fragment before the browser announces it', () => {
        // Set while the first page is still finishing: Inertia writes its own URL, and
        // only then does `hashchange` fire.
        location.hash = '';
        routerListeners.navigate();
        announce('#settings/profile');

        expect(useSettingsModal()).toMatchObject({
            isOpen: true,
            section: 'profile',
        });
        expect(location.hash).toBe('#settings/profile');
    });

    it('puts the fragment back when an Inertia navigation drops it', () => {
        location.hash = '#settings/profile';
        announce();

        // Inertia writes its own URL, which has no fragment, into the history entry.
        location.hash = '';
        routerListeners.navigate();

        expect(replaceState).toHaveBeenCalledWith(
            { id: 1 },
            '',
            '/dashboard?tab=1#settings/profile',
        );
    });

    it('does not undo a section change the browser has not announced yet', () => {
        location.hash = '#settings/profile';
        announce();

        // The fragment changes at once; `hashchange` only fires later.
        location.hash = '#settings/billing';
        routerListeners.navigate();

        expect(replaceState).not.toHaveBeenCalled();
    });

    it('leaves the URL alone after a navigation when settings are closed', () => {
        location.hash = '#pricing';
        announce();

        location.hash = '';
        routerListeners.navigate();

        expect(replaceState).not.toHaveBeenCalled();
    });
});
