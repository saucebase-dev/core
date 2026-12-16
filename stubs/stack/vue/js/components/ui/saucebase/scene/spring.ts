/**
 * A spring as a CSS easing: how a weight of 1 on it comes to rest, sampled into `linear()`,
 * and how many seconds that takes. The browser runs it, so no script moves anything on each frame.
 */
export function spring(
    stiffness: number,
    damping: number,
): { ease: string; seconds: number } {
    const pace = Math.sqrt(stiffness);
    const ratio = damping / (2 * pace);
    const at = (t: number) => {
        if (ratio >= 1) return 1 - Math.exp(-pace * t) * (1 + pace * t);

        const swing = pace * Math.sqrt(1 - ratio * ratio);

        return (
            1 -
            Math.exp(-ratio * pace * t) *
                (Math.cos(swing * t) +
                    ((ratio * pace) / swing) * Math.sin(swing * t))
        );
    };
    // At rest once what is left of the swing is under a thousandth.
    const seconds = Math.log(1000) / (Math.min(ratio, 1) * pace);
    const steps = 40;
    const points = Array.from({ length: steps + 1 }, (_, k) =>
        k === steps ? 1 : +at((seconds * k) / steps).toFixed(3),
    );

    return {
        ease: `linear(${points.join(',')})`,
        seconds: +seconds.toFixed(2),
    };
}
