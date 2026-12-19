import { defineComponent, h } from 'vue';
import { CORNERS, type Corner } from '../../lib/corners';
import {
    getGlobalComponents,
    registerGlobalComponent,
} from './globalComponents';

// The window's corners: see `lib/corners.ts`.

export const Corners = defineComponent({
    name: 'Corners',
    render: () =>
        (Object.keys(CORNERS) as Corner[]).map((corner) =>
            h(
                'div',
                { key: corner, 'data-corner': corner, style: CORNERS[corner] },
                getGlobalComponents(`app::corner.${corner}`).map(
                    (component, i) => h(component, { key: i }),
                ),
            ),
        ),
});

/** Called by the app's entry (`app.ts`). Last in the slot: after what modules put on the page. */
export function registerCorners(): void {
    registerGlobalComponent('app::page.after', Corners, { order: 1000 });
}
