import { iso } from './iso';

// One floor unit across the view, and one unit of height up it.
export const ACROSS = iso(1, -1)[0] / 2;
export const UP = -iso(0, 0, 1)[1];
export const n = (v: number) => v.toFixed(2);

// The base: a tip that narrows to the contact, under two bands. Floor units; heights above the bulb's foot.
export const CAP_BASE = { r: 3.4, tip: 2.4, band: 2.9 };
/** How high the base reaches, how deep it goes into a socket (its lower band), and how wide it is. */
export const BULB_CAP = {
    top: CAP_BASE.band * 2,
    deep: CAP_BASE.band,
    r: CAP_BASE.r,
};
// The glass: a ball, its middle this high, so that it ends about where the base starts.
const BALL = { r: 6.2, at: 14.6 };
// The light's rings, counted from the middle out. The first is `thick` ball radiuses wide and `strong`
// opaque; each one after it is `grow` thicker and `weaken` fainter than the one inside it.
const GLOW = { rings: 5, thick: 0.5, grow: 0.1, strong: 0.3, weaken: 0.04 };

/** Each ring's outer radius, in ball radiuses, and how opaque it is, from the innermost out. */
export function glowRings(
    glow: typeof GLOW,
): { size: number; opacity: number }[] {
    let size = 0;

    return Array.from({ length: glow.rings }, (_, ring) => ({
        size: (size += glow.thick + glow.grow * ring),
        opacity: Math.max(0, glow.strong - glow.weaken * ring),
    }));
}

export const RINGS = glowRings(GLOW);

// The same in view units: the ball's radius, its middle, and where the filament forks.
export const R = BALL.r * ACROSS * 2;
export const CY = -BALL.at * UP;
const FORK = CY + R * 0.3;
/** The box the bulb stands in, from the top of its glass to its foot, in view units round its origin. */
export const BULB_BOX = { x: -R, y: CY - R, width: R * 2, height: R - CY };

export const NY = -BULB_CAP.top * UP;
/**
 * The filament: a stem from the base's top up to the fork, and two short arms. `turn` is how wide
 * the arms show, 1 facing and 0 side on: a turning bulb shows only there.
 */
export function bulbWire(turn = 1): string {
    const arm = n(R * 0.2 * turn);

    return `M0 ${n(NY)}L0 ${n(FORK)}M${n(-R * 0.2 * turn)} ${n(FORK - R * 0.2)}L0 ${n(FORK)}L${arm} ${n(FORK - R * 0.2)}`;
}
export const WIRE = bulbWire();

/**
 * An upright cylinder round the origin, or a cone cut short when its bottom radius `rb` differs:
 * its outline, and the faint crease at its top's near edge.
 */
export function cylinder(
    r: number,
    from: number,
    to: number,
    rb = r,
): { outline: string; crease: string } {
    const [rx, ry] = [n(r * ACROSS * 2), n(r * ACROSS)];
    const [bx, by] = [n(rb * ACROSS * 2), n(rb * ACROSS)];
    const [y0, y1] = [n(-from * UP), n(-to * UP)];

    return {
        outline: `M-${rx} ${y1}L-${bx} ${y0}A${bx} ${by} 0 0 0 ${bx} ${y0}L${rx} ${y1}A${rx} ${ry} 0 0 0 -${rx} ${y1}Z`,
        crease: `M-${rx} ${y1}A${rx} ${ry} 0 0 0 ${rx} ${y1}`,
    };
}

/** The glass's outline, and the far edge of the base's top seen through it. */
export function glass(): { outline: string; through: string } {
    const neck = CAP_BASE.r * ACROSS * 2;
    // Where the glass leaves the ball for the neck: 45 degrees below its middle, on each side. It leaves
    // along the ball's own slope, so the outline has no corner there.
    const [tx, ty] = [R * Math.SQRT1_2, CY + R * Math.SQRT1_2];
    const lean = (NY - ty) / 2;

    return {
        outline: `M-${n(neck)} ${n(NY)}C-${n(neck)} ${n(NY - lean)} -${n(tx - lean)} ${n(ty + lean)} -${n(tx)} ${n(ty)}A${n(R)} ${n(R)} 0 1 1 ${n(tx)} ${n(ty)}C${n(tx - lean)} ${n(ty + lean)} ${n(neck)} ${n(NY - lean)} ${n(neck)} ${n(NY)}A${n(neck)} ${n(neck / 2)} 0 0 1 -${n(neck)} ${n(NY)}Z`,
        through: `M-${n(neck)} ${n(NY)}A${n(neck)} ${n(neck / 2)} 0 0 1 ${n(neck)} ${n(NY)}`,
    };
}
