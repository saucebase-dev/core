/**
 * An isometric view: the floor turned 45 degrees and seen from above at a
 * pitch of 0.5. The floor's origin lands on the view's origin; whoever draws
 * with it moves that to where they want it.
 */
const SCALE = 1.95;
const K = SCALE * Math.SQRT1_2;
const KZ = SCALE * Math.sqrt(0.75);

/** A point of the floor (x, y), at a height z, on the view. */
export function iso(x: number, y: number, z = 0): [number, number] {
    // `+ 0` turns a negative zero into zero.
    return [(x - y) * K + 0, ((x + y) * K) / 2 - z * KZ + 0];
}

/** The SVG transform that lays a flat shape drawn in floor units onto the floor, at a height. */
export function onFloor(z = 0): string {
    return `matrix(${K} ${K / 2} ${-K} ${K / 2} 0 ${-z * KZ})`;
}

/** The index of the point closest to `p`, or -1 when none is within `reach`. */
export function nearest(
    points: [number, number][],
    p: [number, number],
    reach: number,
): number {
    let best = -1;
    let bestAt = reach;

    points.forEach(([x, y], index) => {
        const at = Math.hypot(p[0] - x, p[1] - y);

        if (at < bestAt) {
            bestAt = at;
            best = index;
        }
    });

    return best;
}

/** How many places apart two members of a ring of `size` are, the short way round. */
export function hops(a: number, b: number, size: number): number {
    const d = Math.abs(a - b) % size;

    return Math.min(d, size - d);
}

/**
 * How far a rounded square reaches from its middle, along each axis: its half
 * width towards a side, and less towards a corner, where the rounding cuts in.
 */
export function edge(half: number, r: number, diagonal: boolean): number {
    return diagonal ? half - r * (1 - Math.SQRT1_2) : half;
}
