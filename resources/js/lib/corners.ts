/**
 * The window's corners (`app::corner.*`). What modules float there (a bubble, an alert)
 * stacks out from the corner, lowest `order` nearest it, so two modules never have to know
 * about each other to avoid overlapping.
 *
 * Styled inline, so they need nothing from the app's CSS. The app's entry turns them on
 * with `registerCorners()`.
 */
const EDGE = '1.5rem';
// A classic scrollbar sits between a fixed element and the window's right edge, so the
// right-hand corners move over it by its width (100vw - 100%; nothing where scrollbars
// overlay the page). `--corner-inset-right` lets a panel beside the page push them in.
const RIGHT = `calc(100% - 100vw + ${EDGE} + var(--corner-inset-right, 0px))`;
// `--corner-inset-bottom` does the same for a bar along the bottom.
const BOTTOM = `calc(${EDGE} + var(--corner-inset-bottom, 0px))`;
const BASE = {
    position: 'fixed',
    zIndex: 50,
    display: 'flex',
    gap: '1.25rem',
} as const;
const SLIDE = {
    right: RIGHT,
    alignItems: 'flex-end',
    transition: 'right 300ms ease-in-out, bottom 300ms ease-in-out',
} as const;

export const CORNERS = {
    'top-left': {
        ...BASE,
        top: EDGE,
        left: EDGE,
        flexDirection: 'column',
        alignItems: 'flex-start',
    },
    'top-right': { ...BASE, ...SLIDE, top: EDGE, flexDirection: 'column' },
    'bottom-left': {
        ...BASE,
        bottom: BOTTOM,
        left: EDGE,
        transition: 'bottom 300ms ease-in-out',
        flexDirection: 'column-reverse',
        alignItems: 'flex-start',
    },
    'bottom-right': {
        ...BASE,
        ...SLIDE,
        bottom: BOTTOM,
        flexDirection: 'column-reverse',
    },
} as const;

export type Corner = keyof typeof CORNERS;
