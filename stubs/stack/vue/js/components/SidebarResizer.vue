<script setup lang="ts">
import {
    clampSidebarWidth as clamp,
    SIDEBAR_DEFAULT_WIDTH,
    SIDEBAR_MAX_WIDTH as MAX,
    SIDEBAR_MIN_WIDTH as MIN,
} from '@/composables/useSidebarState';
import { ref } from 'vue';

/**
 * The sidebar's edge: drag it, or use the arrow keys, to resize the sidebar; a double
 * click resets it. Rendered right after the sidebar inside SidebarProvider, so it sits on
 * `--sidebar-width` and hides with the collapsed sidebar (the sidebar is its `peer`).
 * Left-side sidebars only: the width is the pointer's distance from the sidebar's left edge
 * (the window's, or the positioned panel the handle sits in).
 */
defineProps<{
    /** On a panel inside the page (positioned, `relative`) rather than fixed to the window. */
    contained?: boolean;
}>();

const width = defineModel<number | null>('width', { required: true });
const resizing = defineModel<boolean>('resizing', { default: false });

const STEP = 16;

const handle = ref<HTMLElement>();
// The sidebar's left edge: the window's for the app sidebar (the handle is fixed, so it has
// no offsetParent), a panel's own when the handle sits in it (positioned, `relative`).
const origin = () =>
    handle.value?.offsetParent?.getBoundingClientRect().left ?? 0;
function start(event: PointerEvent): void {
    // The primary button only: a right-click's context menu can swallow pointerup.
    if (event.button !== 0) {
        return;
    }

    handle.value?.setPointerCapture(event.pointerId);
    resizing.value = true;
}

function move(event: PointerEvent): void {
    if (resizing.value) {
        width.value = clamp(event.clientX - origin());
    }
}

function nudge(by: number): void {
    // The handle straddles the edge: its middle is the current width.
    const rect = handle.value!.getBoundingClientRect();
    width.value = clamp(rect.left + rect.width / 2 - origin() + by);
}
</script>

<template>
    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- A focusable separator with a value is the WAI-ARIA window splitter: interactive by spec. -->
    <div
        ref="handle"
        role="separator"
        aria-orientation="vertical"
        :aria-label="$t('Resize sidebar')"
        :aria-valuenow="width ?? SIDEBAR_DEFAULT_WIDTH"
        :aria-valuemin="MIN"
        :aria-valuemax="MAX"
        tabindex="0"
        :class="contained ? 'absolute' : 'fixed'"
        data-testid="sidebar-resize"
        class="after:bg-sidebar-border inset-y-0 left-[calc(var(--sidebar-width)-4px)] z-20 hidden w-2 cursor-col-resize touch-none outline-hidden after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:opacity-0 after:transition-opacity hover:after:opacity-100 focus-visible:after:opacity-100 md:block peer-data-[state=collapsed]:hidden"
        @pointerdown="start"
        @pointermove="move"
        @pointerup="resizing = false"
        @pointercancel="resizing = false"
        @lostpointercapture="resizing = false"
        @dblclick="width = null"
        @keydown.left.prevent="nudge(-STEP)"
        @keydown.right.prevent="nudge(STEP)"
    />
</template>
