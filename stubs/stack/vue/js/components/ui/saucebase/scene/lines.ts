import { iso } from './iso';

/**
 * How every line of an isometric drawing is drawn. The colour is the text
 * colour and the width is `--line`, so whoever holds the drawing sets both.
 */
export const LINE =
    'fill-background stroke-current [vector-effect:non-scaling-stroke] [stroke-width:var(--line,1)] [stroke-linecap:round] [stroke-linejoin:round]';
/** An edge inside a solid's outline: the same line, fainter. */
export const CREASE =
    'fill-none stroke-[color-mix(in_oklab,currentColor_40%,var(--background))] [vector-effect:non-scaling-stroke] [stroke-width:var(--line,1)] [stroke-linecap:round]';

export type Point = [number, number];

/** Points along a corner's arc, in floor units; the angles are in degrees. */
export function arc(
    cx: number,
    cy: number,
    r: number,
    from: number,
    to: number,
): Point[] {
    const points: Point[] = [];

    for (let i = 0; i <= 6; i++) {
        const a = ((from + ((to - from) * i) / 6) * Math.PI) / 180;

        points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }

    return points;
}

/** A line through floor points at a height, as path commands. Rounded, so server and browser write the same text. */
export function trace(points: Point[], z: number, start: 'M' | 'L'): string {
    return points
        .map(([x, y], i) => {
            const [sx, sy] = iso(x, y, z);

            return `${i ? 'L' : start}${sx.toFixed(2)} ${sy.toFixed(2)}`;
        })
        .join('');
}

/**
 * The two paths of a box with rounded corners standing at (x, y) on the floor, from
 * height z up by h: one outline round the whole of it, and one fainter crease where
 * its top meets its walls. `hx` and `hy` are half its width and half its depth.
 */
export function boxPaths(box: {
    x?: number;
    y?: number;
    z?: number;
    hx: number;
    hy: number;
    h: number;
    r: number;
}): { outline: string; crease: string } {
    const { x = 0, y = 0, z = 0, hx, hy, h, r } = box;
    const [ax, ay] = [hx - r, hy - r];
    // The rounded rectangle, split where the view sees its leftmost and rightmost points:
    // the half towards the viewer, left to right, and the half away, right to left.
    const near = [
        ...arc(x - ax, y + ay, r, 135, 90),
        ...arc(x + ax, y + ay, r, 90, 0),
        ...arc(x + ax, y - ay, r, 0, -45),
    ];
    const far = [
        ...arc(x + ax, y - ay, r, -45, -90),
        ...arc(x - ax, y - ay, r, -90, -180),
        ...arc(x - ax, y + ay, r, 180, 135),
    ];

    return {
        // The foot's near half, then the top's far half.
        outline: `${trace(near, z, 'M')}${trace(far, z + h, 'L')}Z`,
        crease: trace(near, z + h, 'M'),
    };
}
