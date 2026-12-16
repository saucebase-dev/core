import { boxPaths, CREASE, LINE } from './lines';

/**
 * A box with rounded corners standing at (x, y) on the floor, from height z up
 * by h. Drawn as Hairline draws a solid: one outline round the whole of it, and
 * one fainter crease where its top meets its walls.
 */
export function IsoBox({
    className,
    ...box
}: Parameters<typeof boxPaths>[0] & { className?: string }) {
    const { outline, crease } = boxPaths(box);

    return (
        <g className={className}>
            <path d={outline} className={LINE} />
            <path d={crease} className={CREASE} />
        </g>
    );
}
