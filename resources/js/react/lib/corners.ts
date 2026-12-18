import { createElement, Fragment } from 'react';
import { getGlobalComponents } from './globalComponents';

/**
 * The window's corners (`app::corner.*`). What modules float there (a bubble, an alert)
 * stacks out from the corner, lowest `order` nearest it, so two modules never have to know
 * about each other to avoid overlapping.
 *
 * Rendered from core, in a slot every app already has, and styled inline: an app made
 * before the corners existed gets them with a core update, with nothing to add to its own
 * files or its CSS.
 */
const EDGE = '1.5rem';
// A classic scrollbar sits between a fixed element and the window's right edge, so the
// right-hand corners move over it by its width (100vw - 100%; nothing where scrollbars
// overlay the page). `--corner-inset-right` lets a panel beside the page push them in.
const RIGHT = `calc(100% - 100vw + ${EDGE} + var(--corner-inset-right, 0px))`;
const BASE = {
    position: 'fixed',
    zIndex: 50,
    display: 'flex',
    gap: '1.25rem',
} as const;
const SLIDE = {
    right: RIGHT,
    alignItems: 'flex-end',
    transition: 'right 300ms ease-in-out',
} as const;

const CORNERS = {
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
        bottom: EDGE,
        left: EDGE,
        flexDirection: 'column-reverse',
        alignItems: 'flex-start',
    },
    'bottom-right': {
        ...BASE,
        ...SLIDE,
        bottom: EDGE,
        flexDirection: 'column-reverse',
    },
} as const;

type Corner = keyof typeof CORNERS;

export function Corners() {
    return createElement(
        Fragment,
        null,
        (Object.keys(CORNERS) as Corner[]).map((corner) =>
            createElement(
                'div',
                { key: corner, 'data-corner': corner, style: CORNERS[corner] },
                getGlobalComponents(`app::corner.${corner}`).map(
                    (component, i) => createElement(component, { key: i }),
                ),
            ),
        ),
    );
}
