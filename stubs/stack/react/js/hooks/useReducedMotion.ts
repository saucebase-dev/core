import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
    const query = window.matchMedia(QUERY);

    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

/** Whether the reader asked for less motion. The server can't know, so it renders the motion. */
export function useReducedMotion(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(QUERY).matches,
        () => false,
    );
}
