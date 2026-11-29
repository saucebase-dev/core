import { useCallback, useMemo, useSyncExternalStore } from 'react';

const SIDEBAR_STATE_KEY = 'sidebar:state';
const SIDEBAR_WIDTH_KEY = 'sidebar:width';

/** shadcn's `--sidebar-width` (16rem), the width with nothing saved. */
export const SIDEBAR_DEFAULT_WIDTH = 256;
export const SIDEBAR_MIN_WIDTH = 224;
export const SIDEBAR_MAX_WIDTH = 448;

export const clampSidebarWidth = (px: number) =>
    Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, px)));

// Storage as an external store. Hydration renders the server snapshot (no storage there),
// so it matches the server's markup; React then re-renders with the saved value. A layout
// mounted later by a visit reads storage at once.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener('storage', listener);

    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
}

function readRaw(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function useStored<T>(key: string, fallback: T) {
    const raw = useSyncExternalStore(
        subscribe,
        () => readRaw(key),
        () => null,
    );

    const value = useMemo<T>(() => {
        try {
            return raw !== null ? (JSON.parse(raw) as T) : fallback;
        } catch {
            return fallback;
        }
    }, [raw, fallback]);

    const setValue = useCallback(
        (next: T | ((current: T) => T)) => {
            const resolved =
                typeof next === 'function'
                    ? (next as (current: T) => T)(value)
                    : next;

            try {
                localStorage.setItem(key, JSON.stringify(resolved));
            } catch {
                // ignore storage errors
            }

            listeners.forEach((listener) => listener());
        },
        [key, value],
    );

    return [value, setValue] as const;
}

/**
 * Sidebar state, kept in localStorage across visits and reloads. `width` is the
 * width the user dragged it to, in pixels, or null for the default.
 */
export function useSidebarState() {
    const [isOpen, setIsOpen] = useStored<boolean>(SIDEBAR_STATE_KEY, true);
    const [stored, setWidth] = useStored<number | null>(
        SIDEBAR_WIDTH_KEY,
        null,
    );
    // A width stored by an older build, or edited by hand, still lands in range.
    const width =
        typeof stored === 'number' && Number.isFinite(stored)
            ? clampSidebarWidth(stored)
            : null;

    return { isOpen, setIsOpen, width, setWidth };
}
