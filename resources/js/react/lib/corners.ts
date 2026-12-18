import { createElement, Fragment } from 'react';
import { CORNERS, type Corner } from '../../lib/corners';
import { getGlobalComponents } from './globalComponents';

// Core renders the window's corners itself: see `lib/corners.ts` for why.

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
