import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';
import { BULB_CAP, bulbWire } from './bulb';
import { iso } from './iso';
import { arc, LINE, type Point } from './lines';
import { spring } from './spring';

/** One place on the floor: the module's id, the name its rising base uncovers, and the icon on its block. */
export interface SceneSlot {
    id: string;
    name: string;
    icon: LucideIcon;
}

// The view: 400 by 320, with the floor's origin a little below its middle.
export const VIEW = { width: 400, height: 320, cx: 200, cy: 196 };
// How much bigger than its box the whole drawing is. It runs past the box's edges on purpose.
export const ZOOM = 1.2;
// Floor units. A base is a rounded slab; the hub is a thicker one in the middle.
export const PITCH = 52;
export const BASE = { hx: 14, hy: 14, r: 5, h: 3 };
export const HUB = { hx: 17, hy: 17, r: 7, h: 8 };
// A chosen block is cut this much shorter from below, so it stands clear of its base.
export const BLOCK = { hx: 10, hy: 10, r: 3.5, h: 10, clear: 2 };
// A module's icon lies flat on its block's top, this wide; chosen, it lifts this far off it, in view units,
// and leaves a shadow this strong. A copy this far down and left of it, behind, gives it a hard edge.
// It sits `at` this far from the block's middle, in view units: right and up.
export const ICON = {
    size: 12,
    lift: 4,
    shadow: 0.2,
    edge: { x: -0.6, y: 2 },
    at: { x: 1, y: -2 },
};
// The bulb that floats over the hub: how high its foot is above the hub's top, how deep its cap goes
// into the hub when it is screwed in, and how wide the socket it goes into is. Floor units.
export const BULB = { up: 9, deep: BULB_CAP.deep, socket: BULB_CAP.r + 0.1 };
// The bulb's round, again and again: it floats, screws itself into the hub, stays, unscrews, floats.
// The seconds a round takes, and when each step ends, as a share of it.
export const ROUND = {
    duration: 14,
    times: [0, 0.08, 0.16, 0.25, 0.75, 0.84, 0.92, 1],
};
// The pointer on the floating bulb: it lifts this far, in view units, and its filament sparks. Kept there
// this long, in milliseconds, the bulb is plugged in. `reach` is how far round the bulb the pointer counts.
export const HOVER = { lift: 3, dwell: 700, reach: 3 };

/** Whether the bulb floats over the hub at this share of the round: not in, and not on its way in or out. */
export function afloat(at: number): boolean {
    return at <= ROUND.times[2] || at >= ROUND.times[5];
}

/**
 * The share of the round to go on from, to plug the bulb in now. A floating bulb goes up and comes down
 * the same way, so there is a moment of its way down with the bulb as high as it is now: the bulb does
 * not jump. A bulb that is in, or on its way, goes on from where it is.
 */
export function plugFrom(at: number): number {
    const [, peak, down, , , up, top] = ROUND.times;

    if (!afloat(at)) return at;
    if (at < peak) return down - at;
    if (at <= down) return at;
    if (at < top) return down - (at - up);

    return peak + (at - top);
}

// A bulb looks the same from every side, so its turns show in the filament: seen from the side, a turning
// fork is as wide as the cosine of its angle. Two turns on the way in and two on the way out, at an even pace.
const TURNS: { times: number[]; scaleX: number[] } = {
    times: [0],
    scaleX: [1],
};
for (const [from, to] of [
    [ROUND.times[2], ROUND.times[3]],
    [ROUND.times[4], ROUND.times[5]],
]) {
    for (let k = 0; k <= 16; k++) {
        TURNS.times.push(from + ((to - from) * k) / 16);
        TURNS.scaleX.push(Math.cos((Math.PI * 4 * k) / 16));
    }
}
TURNS.times.push(1);
TURNS.scaleX.push(1);
// The light: on only once the turns have ended and the bulb is in, off before it turns to leave.
// Its rings come on one after another from the middle out, and go off from the outside in.
const LIT = {
    from: ROUND.times[3] + 0.01,
    to: ROUND.times[4] - 0.01,
    gap: 0.018,
    fade: 0.06,
};
// A fade's shape, slow at both ends: the light keeps an even pace, so its ease is drawn in steps.
const EASE = [0, 0.1, 0.5, 0.9, 1];
// Before it lights, the bulb blinks like a bad contact: the innermost ring flashes this many times.
// Each flash: how long it is on, how long off after it, and how bright, the times as shares of the round.
const BLINKS = [
    [0.006, 0.008, 0.6],
    [0.006, 0.012, 0.8],
    [0.009, 0.016, 1],
];
const SNAP = 0.001;
const BLINK = BLINKS.reduce((span, [on, off]) => span + on + off, 0);
const lit = (ring: number) => {
    const on = LIT.from + BLINK + ring * LIT.gap;
    const off = LIT.to - LIT.fade - ring * LIT.gap;
    const steps = (from: number) =>
        EASE.map((_, k) => from + (LIT.fade * k) / (EASE.length - 1));
    const flash = { times: [] as number[], opacity: [] as number[] };

    if (ring === 0) {
        let start = LIT.from;

        for (const [long, pause, bright] of BLINKS) {
            flash.times.push(
                start,
                start + SNAP,
                start + long,
                start + long + SNAP,
            );
            flash.opacity.push(0, bright, bright, 0);
            start += long + pause;
        }
    }

    return {
        times: [0, ...flash.times, ...steps(on), ...steps(off), 1],
        opacity: [0, ...flash.opacity, ...EASE, ...[...EASE].reverse(), 0],
    };
};
// The bulb's place over the hub, how far down it goes to be screwed in, and the hub's top, where its cap disappears.
export const [BX, BY] = iso(0, 0, HUB.h + BULB.up);
export const SINK = -iso(0, 0, BULB.up + BULB.deep)[1];
export const [, TOP] = iso(0, 0, HUB.h);
// The round is the browser's to run: CSS animations, all one round long and started together, so none
// runs ahead of another, and no script writes a style on each frame.
const frames = (name: string, times: number[], at: (step: number) => string) =>
    `@keyframes ${name}{${times.map((time, step) => `${+(time * 100).toFixed(3)}%{${at(step)}}`).join('')}}`;
const TRAVEL = [0, -5, 0, SINK, SINK, 0, -5, 0];
export const KEYFRAMES = [
    frames(
        'scene-travel',
        ROUND.times,
        (k) => `transform:translateY(${TRAVEL[k].toFixed(2)}px)`,
    ),
    // The filament's shape is redrawn as it turns. A browser that cannot ease a path's shape leaves it facing.
    frames(
        'scene-turn',
        TURNS.times,
        (k) => `d:path("${bulbWire(TURNS.scaleX[k])}")`,
    ),
    // The light on the hub's top follows the innermost ring, fainter.
    frames(
        'scene-pool',
        lit(0).times,
        (k) => `opacity:${+(lit(0).opacity[k] * 0.64).toFixed(3)}`,
    ),
    ...[0, 1, 2, 3, 4].map((ring) =>
        frames(
            `scene-lit-${ring}`,
            lit(ring).times,
            (k) => `opacity:${lit(ring).opacity[k]}`,
        ),
    ),
    // The spark of a bulb that is not plugged in: two short flashes, then a longer one.
    '@keyframes scene-spark{0%,4%,14%,20%,32%,48%,100%{opacity:0}6%,12%{opacity:.6}22%,30%{opacity:.8}52%,90%{opacity:1}}',
    // One dash and one gap is 9: the dashes run by moving that far, again and again.
    '@keyframes scene-dash{to{stroke-dashoffset:-9}}',
].join('');

// How many rings of places the floor has round the hub: enough to run past a wide section on every side.
const FLOOR_RINGS = 6;
const FLOOR = (FLOOR_RINGS + 0.5) * PITCH;
// The modules still to come: every place outside the eight. Only their footprints are marked.
export const COMING: Point[] = [];
for (let i = -FLOOR_RINGS; i <= FLOOR_RINGS; i++) {
    for (let j = -FLOOR_RINGS; j <= FLOOR_RINGS; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) >= 2) COMING.push([i, j]);
    }
}
// The eight places round the hub, in ring order, so neighbours in the list are neighbours on the floor.
export const CELLS: Point[] = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
];
// How far the chosen base rises, in view units, and how much of that its neighbours take, by hops.
export const RISE = 27;
export const FALL = [1, 0.5, 0.2, 0.06, 0];
// How a base goes up, loose, and comes back down, without a bounce; and how an icon lifts off its block.
export const UP_SPRING = spring(70, 9);
export const DOWN_SPRING = spring(40, 12.4);
export const LIFT = spring(120, 12);
export const DASHED = cn(LINE, 'fill-none [stroke-dasharray:4_5]');
export const QUIET = 'text-muted-foreground';
export const BRIGHT = 'text-foreground [--line:1.4]';
export const SHIFT = 'transition-[color,stroke-width] duration-300';

// The lit bulb is a light this high over the hub's middle, in floor units: a box's shadow is its footprint
// and its top's, seen from there, on the floor.
const LIGHT = { h: 32 };
// How much black the shadows take is the scene's `--scene-shade`: more on a dark page, where 5% is lost.
export const SHADE =
    'color-mix(in oklab, var(--background), black var(--scene-shade))';
const SPREAD = LIGHT.h / (LIGHT.h - BASE.h - BLOCK.h);
// How far a shadow runs past its box: as far as the light throws the far corner of a box at a corner
// of the hub. A box beside the hub gets the same, so the eight are of one length.
const THROW = (SPREAD - 1) * Math.hypot(PITCH + BASE.hx, PITCH + BASE.hy);

/** The shadow of the box at (x, y), as floor points round its outline: the box's footprint, and on from it, away from the bulb. */
export function cast(x: number, y: number): Point[] {
    const foot = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
    ].flatMap(([i, j], turn) =>
        arc(
            x + i * (BASE.hx - BASE.r),
            y + j * (BASE.hy - BASE.r),
            BASE.r,
            turn * 90,
            turn * 90 + 90,
        ),
    );
    // The two lines from the hub's middle that touch the footprint are the shadow's sides. Its far end
    // is a straight cut across them, `THROW` past the box's far side.
    const far = Math.hypot(x, y);
    const [ux, uy] = [x / far, y / far];
    const along = ([px, py]: Point) => px * ux + py * uy;
    const turn = ([px, py]: Point) => (px * uy - py * ux) / along([px, py]);
    const end = Math.max(...foot.map(along)) + THROW;
    const sides = [
        foot.reduce((a, b) => (turn(b) < turn(a) ? b : a), foot[0]),
        foot.reduce((a, b) => (turn(b) > turn(a) ? b : a), foot[0]),
    ].map((p): Point => [(p[0] * end) / along(p), (p[1] * end) / along(p)]);
    const points = [...foot, ...sides].sort(
        (a, b) => a[0] - b[0] || a[1] - b[1],
    );
    // The outline round all of them: a lower and an upper chain, each kept turning one way.
    const chain = (run: Point[]) => {
        const kept: Point[] = [];

        for (const p of run) {
            while (kept.length >= 2) {
                const [a, b] = kept.slice(-2);

                if (
                    (b[0] - a[0]) * (p[1] - a[1]) -
                        (b[1] - a[1]) * (p[0] - a[0]) >
                    0
                )
                    break;
                kept.pop();
            }
            kept.push(p);
        }

        return kept.slice(0, -1);
    };

    return [...chain(points), ...chain([...points].reverse())];
}

// The floor never changes: its grid lines, and a dot on every crossing. The dots are one path of
// strokes with no length and round ends, so the many of them are one thing to paint.
export const at = (p: Point) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const GRID_PARTS: string[] = [];
const DOT_PARTS: string[] = [];
for (let v = -FLOOR; v <= FLOOR; v += PITCH / 2) {
    GRID_PARTS.push(
        `M${at(iso(v, -FLOOR))}L${at(iso(v, FLOOR))}M${at(iso(-FLOOR, v))}L${at(iso(FLOOR, v))}`,
    );
    for (let w = -FLOOR; w <= FLOOR; w += PITCH / 2) {
        DOT_PARTS.push(`M${at(iso(v, w))}h0`);
    }
}
export const GRID = GRID_PARTS.join('');
export const DOTS = DOT_PARTS.join('');

/** The most of a name a footprint holds at the label's size (monospace); a longer one ends in "…". */
const NAME_FITS = 8;
export const shortName = (name: string) =>
    name.length > NAME_FITS
        ? `${name.slice(0, NAME_FITS - 1).trimEnd()}…`
        : name;
