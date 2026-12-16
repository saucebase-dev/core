import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';
import { useT } from '@saucebase/react/i18n';
import {
    useEffect,
    useId,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent,
    type ReactNode,
} from 'react';
import { BULB_BOX } from './bulb';
import { edge, hops, iso, nearest, onFloor } from './iso';
import { IsoBox } from './IsoBox';
import { IsoBulb, IsoBulbLight } from './IsoBulb';
import { CREASE, LINE } from './lines';
import {
    afloat,
    at,
    BASE,
    BLOCK,
    BRIGHT,
    BULB,
    BX,
    BY,
    cast,
    CELLS,
    COMING,
    DASHED,
    DOTS,
    DOWN_SPRING,
    FALL,
    GRID,
    HOVER,
    HUB,
    ICON,
    KEYFRAMES,
    LIFT,
    shortName,
    PITCH,
    plugFrom,
    QUIET,
    RISE,
    ROUND,
    SHADE,
    SHIFT,
    SINK,
    TOP,
    UP_SPRING,
    VIEW,
    ZOOM,
    type SceneSlot,
} from './scene';

/** One sheet of the scene, the size of the whole view. `lively` gives it its own layer in the browser. */
function Layer({
    lively,
    children,
}: {
    lively?: boolean;
    children: ReactNode;
}) {
    return (
        <svg
            viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
            className={cn(
                'absolute inset-0 size-full overflow-visible',
                lively && 'will-change-transform',
            )}
            aria-hidden="true"
        >
            <g transform={`translate(${VIEW.cx} ${VIEW.cy}) scale(${ZOOM})`}>
                {children}
            </g>
        </svg>
    );
}

/**
 * A hub on a dotted floor with up to eight bases round it, each holding a module's
 * block, and the footprints of the modules still to come round those. It draws past
 * its own box on every side: whoever places it clips and fades it. The base under the
 * pointer rises with its block and uncovers the module's name; its neighbours rise
 * less, and its link to the hub runs. With no pointer on it, the scene walks round the
 * bases by itself. A bulb floats over the hub, screws itself in and lights up.
 */
export function ModuleScene({
    slots,
    paused: asked = false,
    onRound,
    className,
    testId,
}: {
    slots: SceneSlot[];
    /** Stops the scene where it is: the bulb, and the walk round the bases. The pointer still chooses a base, and still plugs the bulb in. */
    paused?: boolean;
    /** Called each time the bulb ends a round, with how many it has ended. */
    onRound?: (rounds: number) => void;
    className?: string;
    testId?: string;
}) {
    const t = useT();
    const calm = useReducedMotion();
    // Out of view, the scene stops by itself: nobody sees it, and it costs nothing.
    const view = useRef<HTMLDivElement>(null);
    const [seen, setSeen] = useState(true);
    // A round the visitor started by plugging the bulb in runs to its end, paused or not.
    const [played, setPlayed] = useState(false);
    const paused = (asked && !played) || !seen;

    useEffect(() => {
        const watch = new IntersectionObserver(([entry]) =>
            setSeen(entry.isIntersecting),
        );

        watch.observe(view.current!);
        return () => watch.disconnect();
    }, []);

    const glow = useId();
    const socket = useId();
    const shade = useId();
    const warm = useId();
    const [bx, by, sink, top] = [BX, BY, SINK, TOP];
    const [rx] = iso(BULB.socket, -BULB.socket);
    const rounds = useRef(0);
    // One part's share of the round. A pause holds every part where it is, and picks up from there.
    const round = (name: string, ease = 'linear'): CSSProperties =>
        calm
            ? {}
            : {
                  animation: `${name} ${ROUND.duration}s ${ease} infinite ${paused ? 'paused' : 'running'}`,
              };
    const [active, setActive] = useState(-1);
    const [hovered, setHovered] = useState(false);
    // The pointer is on the floating bulb: it lifts and sparks, and after a while it is plugged in.
    const [nudged, setNudged] = useState(false);
    const dwell = useRef(0);

    useEffect(() => () => window.clearTimeout(dwell.current), []);

    /** The round's animations: every one of the scene's that is one round long. */
    const parts = () =>
        view
            .current!.getAnimations({ subtree: true })
            .filter(
                (part) =>
                    part.effect?.getTiming().duration === ROUND.duration * 1000,
            );
    /** The share of the round the bulb is at. */
    const now = (round: Animation[]) =>
        (Number(round[0]?.currentTime ?? 0) / 1000 / ROUND.duration) % 1;

    function plug() {
        window.clearTimeout(dwell.current);
        setNudged(false);
        if (calm) return;

        const round = parts();
        const at = now(round);
        const from = plugFrom(at);

        // Every part moves to the same moment, so none runs ahead of another.
        if (from !== at)
            round.forEach(
                (part) => (part.currentTime = from * ROUND.duration * 1000),
            );
        setPlayed(true);
    }

    function onBulb() {
        setHovered(true);
        setActive(-1);
        if (calm || !afloat(now(parts()))) return;

        setNudged(true);
        dwell.current = window.setTimeout(plug, HOVER.dwell);
    }

    function offBulb() {
        window.clearTimeout(dwell.current);
        setNudged(false);
    }
    const places = slots.slice(0, CELLS.length).map((slot, index) => ({
        ...slot,
        index,
        x: CELLS[index][0] * PITCH,
        y: CELLS[index][1] * PITCH,
    }));
    const count = places.length;
    /** How far the base at `index` is up, and how it moves there: the chosen one the most, its neighbours less, by hops. */
    const lift = (index: number) => {
        const hop = active < 0 ? 4 : hops(index, active, count);
        const rise = RISE * FALL[Math.min(hop, 4)];
        const move = rise ? UP_SPRING : DOWN_SPRING;

        return {
            rise,
            timing: `${move.seconds}s ${move.ease} ${active < 0 ? 0 : hop * 0.07}s`,
        };
    };

    // The walk: one base after another, until a pointer arrives.
    useEffect(() => {
        if (hovered || calm || paused || count === 0) return;

        const timer = window.setInterval(
            () => setActive((now) => (now + 1) % count),
            2200,
        );

        return () => window.clearInterval(timer);
    }, [hovered, calm, paused, count]);

    function onMove(event: PointerEvent<HTMLDivElement>) {
        const box = event.currentTarget.getBoundingClientRect();
        const at: [number, number] = [
            (((event.clientX - box.left) / box.width) * VIEW.width - VIEW.cx) /
                ZOOM,
            (((event.clientY - box.top) / box.height) * VIEW.height - VIEW.cy) /
                ZOOM,
        ];

        setHovered(true);
        setActive(
            nearest(
                places.map((p) => iso(p.x, p.y, 12)),
                at,
                46,
            ),
        );
    }

    const hub = (
        <g key="hub" className={QUIET}>
            <IsoBox {...HUB} />
            <rect
                x={-13}
                y={-13}
                width={26}
                height={26}
                rx={4}
                transform={onFloor(HUB.h)}
                className={CREASE}
            />
            <rect
                x={-7}
                y={-7}
                width={14}
                height={14}
                rx={2}
                transform={onFloor(HUB.h)}
                className={cn(
                    LINE,
                    SHIFT,
                    'fill-none',
                    active < 0 && 'text-foreground',
                )}
            />
        </g>
    );

    return (
        <div
            ref={view}
            className={cn(
                'relative [--scene-shade:5%] dark:[--scene-shade:35%]',
                className,
            )}
            style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}
            role="img"
            aria-label={t('Eight modules round a hub, each joined to it.')}
            onPointerMove={onMove}
            onPointerLeave={() => {
                setHovered(false);
                setActive(-1);
            }}
            data-testid={testId}
            data-active={active < 0 ? undefined : places[active]?.id}
        >
            <style>{KEYFRAMES}</style>
            {/* Four sheets, one on the other. What moves all the time (the running dashes, the bulb) has a sheet
                of its own, so the browser redraws that small sheet each frame and not the whole floor. */}
            <Layer>
                <path
                    d={GRID}
                    className="stroke-border fill-none [vector-effect:non-scaling-stroke]"
                />
                <path
                    d={DOTS}
                    className="stroke-border fill-none [stroke-width:1.6] [stroke-linecap:round]"
                />

                {/* The modules still to come: a footprint each, and nothing on it yet. */}
                <g className={cn(QUIET, 'opacity-60')}>
                    {COMING.map(([i, j]) => (
                        <rect
                            key={`${i} ${j}`}
                            x={i * PITCH - BASE.hx}
                            y={j * PITCH - BASE.hy}
                            width={BASE.hx * 2}
                            height={BASE.hy * 2}
                            rx={BASE.r}
                            transform={onFloor()}
                            // Filled as the floor behind the page's last question is: 15% of the
                            // border colour, once this group's own faintness is on it.
                            className={cn(DASHED, 'fill-border/25')}
                        />
                    ))}
                </g>
            </Layer>
            <Layer lively>
                {/* The lit bulb's light on the floor: a faint warm round from under the hub, out past the bases. */}
                <radialGradient id={warm} className="text-amber-300">
                    <stop
                        offset="0"
                        stopColor="currentColor"
                        stopOpacity="0.05"
                    />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </radialGradient>
                <circle
                    r={PITCH * 2}
                    transform={onFloor()}
                    fill={`url(#${warm})`}
                    style={{ opacity: 0, ...round('scene-lit-0') }}
                    data-light
                />
                {/* The boxes' shadows, under all else that lies on the floor. The lit bulb casts them, so they
                    come and go with its light, blinks and all. A box that is up has less of one, by how far up. */}
                {places.map((p) => {
                    // It fades from the box's middle to its far end. The fade is laid on the floor, so it is
                    // gone all along the far end's cut, and not across it.
                    const outline = cast(p.x, p.y);
                    const far = Math.hypot(p.x, p.y);
                    const end =
                        Math.max(
                            ...outline.map(([x, y]) => x * p.x + y * p.y),
                        ) /
                        far ** 2;
                    const { rise, timing } = lift(p.index);

                    return (
                        <g
                            key={p.id}
                            style={{
                                opacity: 1 - rise / RISE,
                                transition: calm
                                    ? undefined
                                    : `opacity ${timing}`,
                            }}
                        >
                            <linearGradient
                                id={`${shade}-${p.index}`}
                                gradientUnits="userSpaceOnUse"
                                gradientTransform={onFloor()}
                                x1={p.x}
                                y1={p.y}
                                x2={p.x * end}
                                y2={p.y * end}
                            >
                                <stop offset="0" style={{ stopColor: SHADE }} />
                                <stop
                                    offset="1"
                                    style={{ stopColor: SHADE }}
                                    stopOpacity={0}
                                />
                            </linearGradient>
                            <path
                                d={`M${outline
                                    .map(([x, y]) => at(iso(x, y)))
                                    .join('L')}Z`}
                                fill={`url(#${shade}-${p.index})`}
                                style={{ opacity: 0, ...round('scene-lit-0') }}
                                data-shadow
                            />
                        </g>
                    );
                })}
                {/* What lies on the floor: a link to the hub and a footprint for each base. */}
                {places.map((p) => {
                    const reach = Math.max(Math.abs(p.x), Math.abs(p.y));
                    // A link to a corner meets the rounded corners, not the square ones.
                    const corner = p.x !== 0 && p.y !== 0;
                    const from = edge(HUB.hx, HUB.r, corner) / reach;
                    const to = 1 - edge(BASE.hx, BASE.r, corner) / reach;
                    const [x1, y1] = iso(p.x * from, p.y * from);
                    const [x2, y2] = iso(p.x * to, p.y * to);
                    const on = p.index === active;
                    const run =
                        on && !calm && !paused
                            ? { animation: 'scene-dash 0.7s linear infinite' }
                            : undefined;

                    return (
                        <g
                            key={p.id}
                            className={cn(SHIFT, on ? BRIGHT : QUIET)}
                        >
                            <line
                                x1={x1}
                                y1={y1}
                                x2={x2}
                                y2={y2}
                                className={DASHED}
                                style={run}
                            />
                            <rect
                                x={p.x - BASE.hx}
                                y={p.y - BASE.hy}
                                width={BASE.hx * 2}
                                height={BASE.hy * 2}
                                rx={BASE.r}
                                transform={onFloor()}
                                // Filled, so the grid does not run through the name.
                                className={cn(DASHED, 'fill-background/80')}
                                style={run}
                            />
                            {/* The name lies flat in the footprint, along the grid. */}
                            <text
                                x={p.x}
                                y={p.y}
                                transform={onFloor()}
                                textAnchor="middle"
                                dominantBaseline="central"
                                className={cn(
                                    'fill-muted-foreground stroke-none font-mono text-[4.5px] font-medium uppercase transition-opacity duration-300',
                                    on ? 'opacity-100' : 'opacity-0',
                                )}
                            >
                                {shortName(p.name)}
                            </text>
                        </g>
                    );
                })}
            </Layer>
            <Layer>
                {/* Back to front, so a nearer base covers a farther one; the hub stands among them. */}
                {[...places, null]
                    .sort((a, b) => (a ? a.x + a.y : 0) - (b ? b.x + b.y : 0))
                    .map((p) => {
                        if (!p) return hub;

                        const Icon = p.icon;
                        const on = p.index === active;
                        const shadow = on ? ICON.shadow : 0;
                        const { rise, timing } = lift(p.index);

                        return (
                            <g
                                key={p.id}
                                style={{
                                    transform: `translateY(${-rise}px)`,
                                    transition: calm
                                        ? undefined
                                        : `transform ${timing}`,
                                }}
                                data-testid={testId && `${testId}-${p.id}`}
                            >
                                <IsoBox
                                    x={p.x}
                                    y={p.y}
                                    {...BASE}
                                    className={QUIET}
                                />
                                <IsoBox
                                    x={p.x}
                                    y={p.y}
                                    z={BASE.h + (on ? BLOCK.clear : 0)}
                                    hx={BLOCK.hx}
                                    hy={BLOCK.hy}
                                    r={BLOCK.r}
                                    h={BLOCK.h - (on ? BLOCK.clear : 0)}
                                    className={cn(
                                        SHIFT,
                                        // The cut eases in where the browser can ease a path's shape; elsewhere it is at once.
                                        '[&_path]:[transition:d_0.3s_ease]',
                                        p.index === active ? BRIGHT : QUIET,
                                    )}
                                />
                                {/* The icon lies flat on the block's top, upright on the grid, and leans with the grid; its lines
                                        keep their own width. When the module is chosen the icon lifts off, bright,
                                        and a soft quiet copy stays where it lay: its shadow. */}
                                {[false, true].map((lifted) => (
                                    <g
                                        key={String(lifted)}
                                        style={{
                                            transform: `translateY(${lifted && on ? -ICON.lift : 0}px)`,
                                            opacity: lifted ? 1 : shadow,
                                            transition: calm
                                                ? undefined
                                                : `transform ${LIFT.seconds}s ${LIFT.ease}, opacity ${LIFT.seconds}s ${LIFT.ease}, color 0.3s, stroke-width 0.3s`,
                                        }}
                                        className={cn(
                                            SHIFT,
                                            lifted && on ? BRIGHT : QUIET,
                                            !lifted && '[filter:blur(0.6px)]',
                                        )}
                                    >
                                        {/* The icon that lifts has a hard edge: copies of it in steps down and a little left, with no gap,
                                            then its shape filled with the page, then its lines again, so no fill hides one. All move together. */}
                                        {(lifted
                                            ? [4, 3, 2, 1, 'fill', 'line']
                                            : ['line']
                                        ).map((layer) => {
                                            const far =
                                                typeof layer === 'number'
                                                    ? layer / 4
                                                    : 0;

                                            return (
                                                <g
                                                    key={layer}
                                                    transform={`translate(${ICON.at.x + ICON.edge.x * far} ${ICON.at.y + ICON.edge.y * far}) ${onFloor(BASE.h + BLOCK.h)}`}
                                                >
                                                    <Icon
                                                        x={p.x - ICON.size / 2}
                                                        y={p.y - ICON.size / 2}
                                                        size={ICON.size}
                                                        nonScalingStroke
                                                        className={cn(
                                                            '[stroke-width:var(--line,1)]',
                                                            layer === 'fill' &&
                                                                'fill-background',
                                                        )}
                                                        aria-hidden="true"
                                                    />
                                                </g>
                                            );
                                        })}
                                    </g>
                                ))}
                            </g>
                        );
                    })}
            </Layer>
            <Layer lively>
                <defs>
                    {/* The bulb's light: yellow in the middle, gone at the edge. */}
                    <radialGradient id={glow} className="text-amber-300">
                        <stop
                            offset="0"
                            stopColor="currentColor"
                            stopOpacity={0.75}
                        />
                        <stop
                            offset="1"
                            stopColor="currentColor"
                            stopOpacity={0}
                        />
                    </radialGradient>
                    {/* All of the view above the hub's top, and the near half of the socket below it. */}
                    <clipPath id={socket}>
                        <path
                            d={`M-900 -900H900V${top.toFixed(2)}H${rx.toFixed(2)}A${rx.toFixed(2)} ${(rx / 2).toFixed(2)} 0 0 1 ${(-rx).toFixed(2)} ${top.toFixed(2)}H-900Z`}
                        />
                    </clipPath>
                </defs>
                {/* The visitor's idea: a lit bulb that floats over the hub, screws itself into it, stays a
    while and leaves again. Its light falls on the hub's top while it is in. */}
                <circle
                    r={13}
                    transform={onFloor(HUB.h)}
                    fill={`url(#${glow})`}
                    style={{ opacity: 0, ...round('scene-pool') }}
                />
                <ellipse
                    cy={top}
                    rx={rx}
                    ry={rx / 2}
                    className={cn(
                        LINE,
                        SHIFT,
                        'fill-muted-foreground/40',
                        active < 0 ? 'text-foreground' : QUIET,
                    )}
                />
                {/* Clipped at the socket, so the cap goes into the hub and not across it. */}
                <g clipPath={`url(#${socket})`}>
                    <g
                        style={round('scene-travel', 'ease-in-out')}
                        className="cursor-pointer"
                        // A round ends where the bulb's travel starts again. The filament's turn ends there
                        // too, and its event comes up through here: only the travel's own counts.
                        onAnimationIteration={(event) => {
                            if (event.target !== event.currentTarget) return;

                            setPlayed(false);
                            onRound?.(++rounds.current);
                        }}
                        onPointerEnter={onBulb}
                        onPointerLeave={offBulb}
                        // On the bulb, the pointer chooses no base.
                        onPointerMove={(event) => event.stopPropagation()}
                        onClick={plug}
                        data-testid={testId && `${testId}-bulb`}
                        data-nudged={nudged || undefined}
                    >
                        <g transform={`translate(${bx} ${by})`}>
                            {/* What the pointer finds: the bulb's box and a little round it. It does not lift
                                with the bulb, so the bulb cannot lift itself off the pointer. */}
                            <rect
                                x={BULB_BOX.x - HOVER.reach}
                                y={BULB_BOX.y - HOVER.reach}
                                width={BULB_BOX.width + HOVER.reach * 2}
                                height={BULB_BOX.height + HOVER.reach * 2}
                                fill="transparent"
                            />
                            <g
                                style={{
                                    transform: `translateY(${nudged ? -HOVER.lift : 0}px)`,
                                    transition: 'transform 0.3s ease',
                                }}
                            >
                                <IsoBulb
                                    className="text-foreground"
                                    wire={round('scene-turn')}
                                    spark={
                                        nudged
                                            ? {
                                                  animation: `scene-spark ${HOVER.dwell}ms linear`,
                                              }
                                            : undefined
                                    }
                                />
                            </g>
                        </g>
                    </g>
                </g>
                {/* The light shows only while the bulb is in, so it stays where the bulb sits then, outside the clip. */}
                <g
                    className="pointer-events-none"
                    transform={`translate(${bx} ${by + sink})`}
                >
                    <IsoBulbLight
                        light={(ring) => round(`scene-lit-${ring}`)}
                    />
                </g>
            </Layer>
        </div>
    );
}
