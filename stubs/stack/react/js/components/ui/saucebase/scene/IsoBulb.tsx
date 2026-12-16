import { cn } from '@/lib/utils';
import type { CSSProperties } from 'react';
import {
    BULB_CAP,
    CAP_BASE,
    CY,
    cylinder,
    glass,
    n,
    R,
    RINGS,
    WIRE,
} from './bulb';
import { CREASE, LINE } from './lines';

const PARTS = [
    cylinder(CAP_BASE.r * 0.9, -2.6, 0, CAP_BASE.tip),
    cylinder(CAP_BASE.r, 0, CAP_BASE.band),
    cylinder(CAP_BASE.r, CAP_BASE.band, BULB_CAP.top),
];
const SHELL = glass();
const THICK = cn(LINE, 'fill-none [--line:2]');
// The filament again, over the rings: yellow with the first ring, nearly white once the last is on.
const WIRES = [
    [0, 'text-amber-500'],
    [RINGS.length - 1, 'text-yellow-50'],
] as const;

/**
 * A light bulb in the scene's isometric line style, standing on the origin: a
 * round glass that narrows into a banded base, and a filament that rises from the
 * base and forks at the top. A bulb looks the same from every side, so a turn
 * shows only in its filament: `wire` is the style that turns it. Its light is
 * apart, in IsoBulbLight.
 */
export function IsoBulb({
    wire,
    spark,
    className,
}: {
    /** The filament's style: an animation of its shape turns it. */
    wire?: CSSProperties;
    /** The spark's style: an animation of its opacity makes the unplugged bulb blink. Off without one. */
    spark?: CSSProperties;
    className?: string;
}) {
    return (
        <g className={className}>
            {PARTS.map((part, index) => (
                <g key={index}>
                    <path d={part.outline} className={LINE} />
                    <path d={part.crease} className={CREASE} />
                </g>
            ))}
            {/* The glass stands on the base and covers its top. */}
            <path d={SHELL.outline} className={LINE} />
            {/* The far edge of the base's top, faint: seen through the glass. */}
            <path d={SHELL.through} className={CREASE} />
            <path d={WIRE} className={THICK} style={wire} />
            {/* A spark, for a bulb that is not plugged in: the light's first ring and the filament, yellow. */}
            <g style={{ opacity: 0, ...spark }} data-spark>
                <circle
                    cy={n(CY)}
                    r={n(R * RINGS[0].size)}
                    className="fill-amber-300 stroke-none"
                    fillOpacity={RINGS[0].opacity}
                />
                <path d={WIRE} className={cn(THICK, 'text-amber-500')} />
            </g>
        </g>
    );
}

/**
 * The bulb's light, drawn where the bulb stands: rings of see-through yellow round
 * the glass's middle, so the middle, under all of them, is the deepest, and the
 * filament lit over them. Apart from the bulb so that whoever clips the bulb does
 * not clip its light. `light` gives each ring the animation that fades it in and out.
 */
export function IsoBulbLight({
    light,
}: {
    light: (ring: number) => CSSProperties;
}) {
    return (
        <>
            {RINGS.map(({ size, opacity }, ring) => (
                <g
                    key={ring}
                    style={{ opacity: 0, ...light(ring) }}
                    data-ring={ring}
                >
                    <circle
                        cy={n(CY)}
                        r={n(R * size)}
                        className="fill-amber-300 stroke-none"
                        fillOpacity={opacity}
                    />
                </g>
            ))}
            {WIRES.map(([ring, colour]) => (
                <path
                    key={`wire-${ring}`}
                    d={WIRE}
                    className={cn(THICK, colour)}
                    style={{ opacity: 0, ...light(ring) }}
                />
            ))}
        </>
    );
}
