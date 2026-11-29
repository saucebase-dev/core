import { useEffect, useState } from 'react';

const SIDEBAR_STATE_KEY = 'sidebar:state';
const SIDEBAR_WIDTH_KEY = 'sidebar:width';

/** shadcn's `--sidebar-width` (16rem), the width with nothing saved. */
export const SIDEBAR_DEFAULT_WIDTH = 256;
export const SIDEBAR_MIN_WIDTH = 224;
export const SIDEBAR_MAX_WIDTH = 448;

export const clampSidebarWidth = (px: number) =>
    Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, px)));

function useStored<T>(key: string, fallback: T) {
    const [value, setValue] = useState<T>(() => {
        try {
            const stored = localStorage.getItem(key);
            return stored !== null ? JSON.parse(stored) : fallback;
        } catch {
            return fallback;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // ignore storage errors
        }
    }, [key, value]);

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
