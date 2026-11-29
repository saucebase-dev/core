import { StorageSerializers, useLocalStorage } from '@vueuse/core';
import { computed, onMounted, type Ref } from 'vue';

const SIDEBAR_STATE_KEY = 'sidebar:state';
const SIDEBAR_WIDTH_KEY = 'sidebar:width';

/** shadcn's `--sidebar-width` (16rem), the width with nothing saved. */
export const SIDEBAR_DEFAULT_WIDTH = 256;
export const SIDEBAR_MIN_WIDTH = 224;
export const SIDEBAR_MAX_WIDTH = 448;

export const clampSidebarWidth = (px: number) =>
    Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, px)));

// Until the app's first mount, storage waits: a server-rendered page has none, and hydration
// must see the defaults it rendered with, or the saved state is lost to a mismatch. After
// that, a layout mounted by a visit reads it at once (no flash of the default on every page).
let hydrated = false;

/**
 * Composable to manage sidebar state with localStorage persistence.
 *
 * This ensures the sidebar state persists across Inertia navigation
 * and page reloads. `width` is the width the user dragged it to, in
 * pixels, or null for the default.
 */
export function useSidebarState() {
    const initOnMounted = !hydrated;
    onMounted(() => (hydrated = true));

    const isOpen = useLocalStorage<boolean>(SIDEBAR_STATE_KEY, true, {
        initOnMounted,
    }) as Ref<boolean>;

    const stored = useLocalStorage<number | null>(SIDEBAR_WIDTH_KEY, null, {
        serializer: StorageSerializers.object,
        initOnMounted,
    }) as Ref<unknown>;

    // A width stored by an older build, or edited by hand, still lands in range.
    const width = computed<number | null>({
        get: () =>
            typeof stored.value === 'number' && Number.isFinite(stored.value)
                ? clampSidebarWidth(stored.value)
                : null,
        set: (px) => (stored.value = px),
    });

    return {
        isOpen,
        width,
    };
}
