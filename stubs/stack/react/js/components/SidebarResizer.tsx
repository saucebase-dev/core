import { useT } from '@saucebase/react/i18n';
import {
    clampSidebarWidth as clamp,
    SIDEBAR_DEFAULT_WIDTH,
    SIDEBAR_MAX_WIDTH as MAX,
    SIDEBAR_MIN_WIDTH as MIN,
} from '@/hooks/useSidebarState';
import { useRef } from 'react';

const STEP = 16;

interface SidebarResizerProps {
    width: number | null;
    /** On a panel inside the page (positioned, `relative`) rather than fixed to the window. */
    contained?: boolean;
    onWidthChange: (width: number | null) => void;
    resizing: boolean;
    onResizingChange: (resizing: boolean) => void;
}

/**
 * The sidebar's edge: drag it, or use the arrow keys, to resize the sidebar; a double
 * click resets it. Rendered right after the sidebar inside SidebarProvider, so it sits on
 * `--sidebar-width` and hides with the collapsed sidebar (the sidebar is its `peer`).
 * Left-side sidebars only: the width is the pointer's distance from the sidebar's left edge
 * (the window's, or the positioned panel the handle sits in).
 */
export function SidebarResizer({
    width,
    onWidthChange,
    resizing,
    onResizingChange,
    contained = false,
}: SidebarResizerProps) {
    const t = useT();
    const handle = useRef<HTMLDivElement>(null);

    // The sidebar's left edge: the window's for the app sidebar (the handle is fixed, so it
    // has no offsetParent), a panel's own when the handle sits in it (positioned, `relative`).
    const origin = () =>
        handle.current?.offsetParent?.getBoundingClientRect().left ?? 0;

    const nudge = (by: number) => {
        // The handle straddles the edge: its middle is the current width.
        const rect = handle.current!.getBoundingClientRect();
        onWidthChange(clamp(rect.left + rect.width / 2 - origin() + by));
    };

    // A focusable separator with a value is the WAI-ARIA window splitter: interactive by spec.
    /* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */
    return (
        <div
            ref={handle}
            role="separator"
            aria-orientation="vertical"
            aria-label={t('Resize sidebar')}
            aria-valuenow={width ?? SIDEBAR_DEFAULT_WIDTH}
            aria-valuemin={MIN}
            aria-valuemax={MAX}
            tabIndex={0}
            data-testid="sidebar-resize"
            className={`${contained ? 'absolute' : 'fixed'} after:bg-sidebar-border inset-y-0 left-[calc(var(--sidebar-width)-4px)] z-20 hidden w-2 cursor-col-resize touch-none outline-hidden after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:opacity-0 after:transition-opacity hover:after:opacity-100 focus-visible:after:opacity-100 md:block peer-data-[state=collapsed]:hidden`}
            onPointerDown={(event) => {
                // The primary button only: a right-click's context menu can swallow pointerup.
                if (event.button !== 0) {
                    return;
                }

                handle.current?.setPointerCapture(event.pointerId);
                onResizingChange(true);
            }}
            onPointerMove={(event) => {
                if (resizing) {
                    onWidthChange(clamp(event.clientX - origin()));
                }
            }}
            onPointerUp={() => onResizingChange(false)}
            onPointerCancel={() => onResizingChange(false)}
            onLostPointerCapture={() => onResizingChange(false)}
            onDoubleClick={() => onWidthChange(null)}
            onKeyDown={(event) => {
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault();
                    nudge(event.key === 'ArrowLeft' ? -STEP : STEP);
                }
            }}
        />
    );
    /* eslint-enable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */
}
