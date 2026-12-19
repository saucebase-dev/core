import { createElement, Fragment } from 'react';
import { CORNERS, type Corner } from '../../lib/corners';
import {
    getGlobalComponents,
    registerGlobalComponent,
} from './globalComponents';

// The window's corners: see `lib/corners.ts`.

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

/** Called by the app's entry (`app.tsx`). Last in the slot: after what modules put on the page. */
export function registerCorners(): void {
    registerGlobalComponent('app::page.after', Corners, { order: 1000 });
}
