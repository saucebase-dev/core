import { router } from '@inertiajs/react';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import {
    cancelOpening,
    keepOpening,
    parse,
    PREFIX,
} from '../../lib/settingsFragment';

/**
 * Address of a section, for links that open settings rather than navigate.
 *
 * A plain `href` rather than an Inertia visit: the fragment is client-side state,
 * so the anchor must stay an anchor.
 */
export function settingsHref(section?: string): string {
    return section ? `#${PREFIX}/${section}` : `#${PREFIX}`;
}

const listeners = new Set<() => void>();

/** The fragment as this file last saw it, kept to notice when Inertia drops it. */
let fragment = typeof window === 'undefined' ? '' : window.location.hash;

/**
 * `replaceState` does not fire `hashchange`, so the two writers below have to
 * announce themselves; the browser event feeds the same channel.
 */
function notify(): void {
    fragment = window.location.hash;

    for (const listener of listeners) {
        listener();
    }
}

/**
 * Bound once for the lifetime of the app rather than per component. Both the
 * opener and the modal itself read the fragment, and the modal unmounts every
 * time it closes — tearing the listener down with it would leave the fragment
 * unwatched and settings unable to reopen.
 */
if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', (event) => {
        keepOpening(event);
        notify();
    });

    // Inertia writes its own URL into the history entry on every navigation, the
    // first render included, and that URL has no fragment. Without this, a fragment
    // set while one is still finishing is dropped and the modal closes or loses its
    // address.
    router.on('navigate', () => {
        if (parse(fragment).open && window.location.hash === '') {
            window.history.replaceState(
                window.history.state,
                '',
                window.location.pathname + window.location.search + fragment,
            );
        }
    });
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

export function useSettingsModal() {
    // The tracked fragment, not `location.hash`: a redirect back to the page makes
    // Inertia rewrite the URL with the fragment it first loaded, unannounced.
    const current = useSyncExternalStore(
        subscribe,
        () => fragment,
        () => '',
    );

    const parsed = useMemo(() => parse(current), [current]);

    const open = useCallback((section?: string) => {
        window.location.hash = settingsHref(section);
    }, []);

    /**
     * Drop the fragment without adding a history entry, so closing the modal
     * does not leave a dead step the back button has to walk through.
     */
    const close = useCallback(() => {
        if (!parse(window.location.hash).open) {
            return;
        }

        if (!parse(fragment).open) {
            cancelOpening();
        }

        window.history.replaceState(
            window.history.state,
            '',
            window.location.pathname + window.location.search,
        );
        notify();
    }, []);

    /**
     * Put the fragment back after something else rewrote the URL.
     *
     * Inertia owns the history entry and knows nothing about this fragment, so
     * any visit it makes while the modal is open drops it. `replaceState` is
     * used rather than assigning `location.hash` because assigning would fire
     * `hashchange` and re-enter the open/close cycle.
     *
     * Only while settings are open: a save can land after the user closed them, and
     * must not open them again.
     */
    const restore = useCallback((section?: string) => {
        const target = settingsHref(section);

        if (!parse(fragment).open || window.location.hash === target) {
            return;
        }

        window.history.replaceState(
            window.history.state,
            '',
            window.location.pathname + window.location.search + target,
        );
        notify();
    }, []);

    return {
        isOpen: parsed.open,
        section: parsed.section,
        open,
        close,
        restore,
    };
}
