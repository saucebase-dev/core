<script setup lang="ts">
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@vueuse/core';
import {
    computed,
    onBeforeUnmount,
    onMounted,
    ref,
    useId,
    watch,
    type CSSProperties,
} from 'vue';
import { BULB_BOX } from './bulb';
import IsoBox from './IsoBox.vue';
import IsoBulb from './IsoBulb.vue';
import IsoBulbLight from './IsoBulbLight.vue';
import { edge, hops, iso, nearest, onFloor } from './iso';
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

/**
 * A hub on a dotted floor with up to eight bases round it, each holding a module's
 * block, and the footprints of the modules still to come round those. It draws past
 * its own box on every side: whoever places it clips and fades it. The base under the
 * pointer rises with its block and uncovers the module's name; its neighbours rise
 * less, and its link to the hub runs. With no pointer on it, the scene walks round the
 * bases by itself. A bulb floats over the hub, screws itself in and lights up.
 */
const props = withDefaults(
    defineProps<{
        slots: SceneSlot[];
        /** Stops the scene where it is: the bulb, and the walk round the bases. The pointer still chooses a base, and still plugs the bulb in. */
        paused?: boolean;
        testId?: string;
    }>(),
    { paused: false, testId: undefined },
);
const emit = defineEmits<{
    /** Each time the bulb ends a round, with how many it has ended. */
    round: [rounds: number];
}>();

const calm = useMediaQuery('(prefers-reduced-motion: reduce)');
// Out of view, the scene stops by itself: nobody sees it, and it costs nothing.
const view = ref<HTMLDivElement>();
const seen = ref(true);
// A round the visitor started by plugging the bulb in runs to its end, paused or not.
const played = ref(false);
const stopped = computed(() => (props.paused && !played.value) || !seen.value);
let watcher: IntersectionObserver | undefined;

onMounted(() => {
    watcher = new IntersectionObserver(([entry]) => {
        seen.value = entry.isIntersecting;
    });
    watcher.observe(view.value!);
});

const glow = useId();
const socket = useId();
const shade = useId();
const warm = useId();
const [rx] = iso(BULB.socket, -BULB.socket);
let rounds = 0;

/** One part's share of the round. A pause holds every part where it is, and picks up from there. */
const round = (name: string, ease = 'linear'): CSSProperties =>
    calm.value
        ? {}
        : {
              animation: `${name} ${ROUND.duration}s ${ease} infinite ${stopped.value ? 'paused' : 'running'}`,
          };

const active = ref(-1);
const hovered = ref(false);
// The pointer is on the floating bulb: it lifts and sparks, and after a while it is plugged in.
const nudged = ref(false);
let dwell = 0;

/** The round's animations: every one of the scene's that is one round long. */
const parts = () =>
    view
        .value!.getAnimations({ subtree: true })
        .filter(
            (part) =>
                part.effect?.getTiming().duration === ROUND.duration * 1000,
        );
/** The share of the round the bulb is at. */
const now = (running: Animation[]) =>
    (Number(running[0]?.currentTime ?? 0) / 1000 / ROUND.duration) % 1;

function plug() {
    window.clearTimeout(dwell);
    nudged.value = false;
    if (calm.value) return;

    const running = parts();
    const from = plugFrom(now(running));

    // Every part moves to the same moment, so none runs ahead of another.
    running.forEach(
        (part) => (part.currentTime = from * ROUND.duration * 1000),
    );
    played.value = true;
}

function onBulb() {
    hovered.value = true;
    active.value = -1;
    if (calm.value || !afloat(now(parts()))) return;

    nudged.value = true;
    dwell = window.setTimeout(plug, HOVER.dwell);
}

function offBulb() {
    window.clearTimeout(dwell);
    nudged.value = false;
}

const places = computed(() =>
    props.slots.slice(0, CELLS.length).map((slot, index) => ({
        ...slot,
        index,
        x: CELLS[index][0] * PITCH,
        y: CELLS[index][1] * PITCH,
    })),
);

/** How far the base at `index` is up, and how it moves there: the chosen one the most, its neighbours less, by hops. */
function lift(index: number) {
    const hop =
        active.value < 0 ? 4 : hops(index, active.value, places.value.length);
    const rise = RISE * FALL[Math.min(hop, 4)];
    const move = rise ? UP_SPRING : DOWN_SPRING;

    return {
        rise,
        timing: `${move.seconds}s ${move.ease} ${active.value < 0 ? 0 : hop * 0.07}s`,
    };
}

// The walk: one base after another, until a pointer arrives.
watch(
    [hovered, calm, stopped, () => places.value.length],
    ([isHovered, isCalm, isStopped, count], _, onCleanup) => {
        if (isHovered || isCalm || isStopped || count === 0) return;

        const timer = window.setInterval(() => {
            active.value = (active.value + 1) % count;
        }, 2200);

        onCleanup(() => window.clearInterval(timer));
    },
    { immediate: true },
);

onBeforeUnmount(() => {
    window.clearTimeout(dwell);
    watcher?.disconnect();
});

function onMove(event: PointerEvent) {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const point: [number, number] = [
        (((event.clientX - box.left) / box.width) * VIEW.width - VIEW.cx) /
            ZOOM,
        (((event.clientY - box.top) / box.height) * VIEW.height - VIEW.cy) /
            ZOOM,
    ];

    hovered.value = true;
    active.value = nearest(
        places.value.map((p) => iso(p.x, p.y, 12)),
        point,
        46,
    );
}

function onLeave() {
    hovered.value = false;
    active.value = -1;
}

function onIteration(event: AnimationEvent) {
    // A round ends where the bulb's travel starts again; only the travel's own event counts.
    if (event.target !== event.currentTarget) return;

    played.value = false;
    emit('round', ++rounds);
}

/** The shadow each box casts under the lit bulb, with the fade laid along it. */
const shadows = computed(() =>
    places.value.map((p) => {
        const outline = cast(p.x, p.y);
        const far = Math.hypot(p.x, p.y);
        const end =
            Math.max(...outline.map(([x, y]) => x * p.x + y * p.y)) / far ** 2;

        return {
            ...p,
            end,
            d: `M${outline.map(([x, y]) => at(iso(x, y))).join('L')}Z`,
        };
    }),
);

/** What lies on the floor for each base: its link to the hub, from edge to edge. */
const links = computed(() =>
    places.value.map((p) => {
        const reach = Math.max(Math.abs(p.x), Math.abs(p.y));
        // A link to a corner meets the rounded corners, not the square ones.
        const corner = p.x !== 0 && p.y !== 0;
        const from = edge(HUB.hx, HUB.r, corner) / reach;
        const to = 1 - edge(BASE.hx, BASE.r, corner) / reach;

        return {
            ...p,
            from: iso(p.x * from, p.y * from),
            to: iso(p.x * to, p.y * to),
        };
    }),
);

/** Back to front, so a nearer base covers a farther one; the hub (null) stands among them. */
const stack = computed(() =>
    [...places.value, null].sort(
        (a, b) => (a ? a.x + a.y : 0) - (b ? b.x + b.y : 0),
    ),
);

const running = (on: boolean): CSSProperties | undefined =>
    on && !calm.value && !stopped.value
        ? { animation: 'scene-dash 0.7s linear infinite' }
        : undefined;

const layer = {
    viewBox: `0 0 ${VIEW.width} ${VIEW.height}`,
    transform: `translate(${VIEW.cx} ${VIEW.cy}) scale(${ZOOM})`,
};
const LAYER = 'absolute inset-0 size-full overflow-visible';
const ICON_LAYERS = [4, 3, 2, 1, 'fill', 'line'] as const;
const iconTransform = (layerName: (typeof ICON_LAYERS)[number]) => {
    const far = typeof layerName === 'number' ? layerName / 4 : 0;

    return `translate(${ICON.at.x + ICON.edge.x * far} ${ICON.at.y + ICON.edge.y * far}) ${onFloor(BASE.h + BLOCK.h)}`;
};
</script>

<template>
    <div
        ref="view"
        class="relative [--scene-shade:5%] dark:[--scene-shade:35%]"
        :style="{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }"
        role="img"
        :aria-label="$t('Eight modules round a hub, each joined to it.')"
        :data-testid="testId"
        :data-active="active < 0 ? undefined : places[active]?.id"
        @pointermove="onMove"
        @pointerleave="onLeave"
    >
        <!-- As HTML: as text, the server escapes the quotes, which breaks the CSS. -->
        <component :is="'style'" v-html="KEYFRAMES" />

        <!-- Four sheets, one on the other. What moves all the time has a sheet of its own. -->
        <svg :viewBox="layer.viewBox" :class="LAYER" aria-hidden="true">
            <g :transform="layer.transform">
                <path
                    :d="GRID"
                    class="stroke-border fill-none [vector-effect:non-scaling-stroke]"
                />
                <path
                    :d="DOTS"
                    class="stroke-border fill-none [stroke-width:1.6] [stroke-linecap:round]"
                />
                <!-- The modules still to come: a footprint each, and nothing on it yet. -->
                <g :class="cn(QUIET, 'opacity-60')">
                    <rect
                        v-for="[i, j] in COMING"
                        :key="`${i} ${j}`"
                        :x="i * PITCH - BASE.hx"
                        :y="j * PITCH - BASE.hy"
                        :width="BASE.hx * 2"
                        :height="BASE.hy * 2"
                        :rx="BASE.r"
                        :transform="onFloor()"
                        :class="cn(DASHED, 'fill-border/25')"
                    />
                </g>
            </g>
        </svg>

        <svg
            :viewBox="layer.viewBox"
            :class="cn(LAYER, 'will-change-transform')"
            aria-hidden="true"
        >
            <g :transform="layer.transform">
                <!-- The lit bulb's light on the floor: a faint warm round from under the hub, out past the bases. -->
                <radialGradient :id="warm" class="text-amber-300">
                    <stop
                        offset="0"
                        stop-color="currentColor"
                        stop-opacity="0.05"
                    />
                    <stop
                        offset="1"
                        stop-color="currentColor"
                        stop-opacity="0"
                    />
                </radialGradient>
                <circle
                    :r="PITCH * 2"
                    :transform="onFloor()"
                    :fill="`url(#${warm})`"
                    :style="[{ opacity: 0 }, round('scene-lit-0')]"
                    data-light
                />
                <!-- The boxes' shadows, cast by the lit bulb; a box that is up has less of one. -->
                <g
                    v-for="p in shadows"
                    :key="`shadow-${p.id}`"
                    :style="{
                        opacity: 1 - lift(p.index).rise / RISE,
                        transition: calm
                            ? undefined
                            : `opacity ${lift(p.index).timing}`,
                    }"
                >
                    <linearGradient
                        :id="`${shade}-${p.index}`"
                        gradientUnits="userSpaceOnUse"
                        :gradientTransform="onFloor()"
                        :x1="p.x"
                        :y1="p.y"
                        :x2="p.x * p.end"
                        :y2="p.y * p.end"
                    >
                        <stop offset="0" :style="{ stopColor: SHADE }" />
                        <stop
                            offset="1"
                            :style="{ stopColor: SHADE }"
                            stop-opacity="0"
                        />
                    </linearGradient>
                    <path
                        :d="p.d"
                        :fill="`url(#${shade}-${p.index})`"
                        :style="[{ opacity: 0 }, round('scene-lit-0')]"
                        data-shadow
                    />
                </g>
                <!-- What lies on the floor: a link to the hub and a footprint for each base. -->
                <g
                    v-for="p in links"
                    :key="`link-${p.id}`"
                    :class="cn(SHIFT, p.index === active ? BRIGHT : QUIET)"
                >
                    <line
                        :x1="p.from[0]"
                        :y1="p.from[1]"
                        :x2="p.to[0]"
                        :y2="p.to[1]"
                        :class="DASHED"
                        :style="running(p.index === active)"
                    />
                    <rect
                        :x="p.x - BASE.hx"
                        :y="p.y - BASE.hy"
                        :width="BASE.hx * 2"
                        :height="BASE.hy * 2"
                        :rx="BASE.r"
                        :transform="onFloor()"
                        :class="cn(DASHED, 'fill-background/80')"
                        :style="running(p.index === active)"
                    />
                    <!-- The name lies flat in the footprint, along the grid. -->
                    <text
                        :x="p.x"
                        :y="p.y"
                        :transform="onFloor()"
                        text-anchor="middle"
                        dominant-baseline="central"
                        :class="
                            cn(
                                'fill-muted-foreground stroke-none font-mono text-[4.5px] font-medium uppercase transition-opacity duration-300',
                                p.index === active
                                    ? 'opacity-100'
                                    : 'opacity-0',
                            )
                        "
                    >
                        {{ shortName(p.name) }}
                    </text>
                </g>
            </g>
        </svg>

        <svg :viewBox="layer.viewBox" :class="LAYER" aria-hidden="true">
            <g :transform="layer.transform">
                <template v-for="p in stack" :key="p ? p.id : 'hub'">
                    <g v-if="!p" :class="QUIET">
                        <IsoBox v-bind="HUB" />
                        <rect
                            x="-13"
                            y="-13"
                            width="26"
                            height="26"
                            rx="4"
                            :transform="onFloor(HUB.h)"
                            :class="CREASE"
                        />
                        <rect
                            x="-7"
                            y="-7"
                            width="14"
                            height="14"
                            rx="2"
                            :transform="onFloor(HUB.h)"
                            :class="
                                cn(
                                    LINE,
                                    SHIFT,
                                    'fill-none',
                                    active < 0 && 'text-foreground',
                                )
                            "
                        />
                    </g>
                    <g
                        v-else
                        :style="{
                            transform: `translateY(${-lift(p.index).rise}px)`,
                            transition: calm
                                ? undefined
                                : `transform ${lift(p.index).timing}`,
                        }"
                        :data-testid="testId && `${testId}-${p.id}`"
                    >
                        <IsoBox
                            :x="p.x"
                            :y="p.y"
                            v-bind="BASE"
                            :class="QUIET"
                        />
                        <IsoBox
                            :x="p.x"
                            :y="p.y"
                            :z="BASE.h + (p.index === active ? BLOCK.clear : 0)"
                            :hx="BLOCK.hx"
                            :hy="BLOCK.hy"
                            :r="BLOCK.r"
                            :h="
                                BLOCK.h - (p.index === active ? BLOCK.clear : 0)
                            "
                            :class="
                                cn(
                                    SHIFT,
                                    '[&_path]:[transition:d_0.3s_ease]',
                                    p.index === active ? BRIGHT : QUIET,
                                )
                            "
                        />
                        <!-- The icon lies flat on the block's top. Chosen, it lifts off, bright, and a soft quiet copy stays: its shadow. -->
                        <g
                            v-for="lifted in [false, true]"
                            :key="String(lifted)"
                            :style="{
                                transform: `translateY(${lifted && p.index === active ? -ICON.lift : 0}px)`,
                                opacity: lifted
                                    ? 1
                                    : p.index === active
                                      ? ICON.shadow
                                      : 0,
                                transition: calm
                                    ? undefined
                                    : `transform ${LIFT.seconds}s ${LIFT.ease}, opacity ${LIFT.seconds}s ${LIFT.ease}, color 0.3s, stroke-width 0.3s`,
                            }"
                            :class="
                                cn(
                                    SHIFT,
                                    lifted && p.index === active
                                        ? BRIGHT
                                        : QUIET,
                                    !lifted && '[filter:blur(0.6px)]',
                                )
                            "
                        >
                            <!-- The lifted icon has a hard edge: copies in steps down and left, its shape filled, then its lines. -->
                            <g
                                v-for="layerName in lifted
                                    ? ICON_LAYERS
                                    : (['line'] as const)"
                                :key="layerName"
                                :transform="iconTransform(layerName)"
                            >
                                <component
                                    :is="p.icon"
                                    :x="p.x - ICON.size / 2"
                                    :y="p.y - ICON.size / 2"
                                    :size="ICON.size"
                                    non-scaling-stroke
                                    :class="
                                        cn(
                                            '[stroke-width:var(--line,1)]',
                                            layerName === 'fill' &&
                                                'fill-background',
                                        )
                                    "
                                    aria-hidden="true"
                                />
                            </g>
                        </g>
                    </g>
                </template>
            </g>
        </svg>

        <svg
            :viewBox="layer.viewBox"
            :class="cn(LAYER, 'will-change-transform')"
            aria-hidden="true"
        >
            <g :transform="layer.transform">
                <defs>
                    <!-- The bulb's light: yellow in the middle, gone at the edge. -->
                    <radialGradient :id="glow" class="text-amber-300">
                        <stop
                            offset="0"
                            stop-color="currentColor"
                            stop-opacity="0.75"
                        />
                        <stop
                            offset="1"
                            stop-color="currentColor"
                            stop-opacity="0"
                        />
                    </radialGradient>
                    <!-- All of the view above the hub's top, and the near half of the socket below it. -->
                    <clipPath :id="socket">
                        <path
                            :d="`M-900 -900H900V${TOP.toFixed(2)}H${rx.toFixed(2)}A${rx.toFixed(2)} ${(rx / 2).toFixed(2)} 0 0 1 ${(-rx).toFixed(2)} ${TOP.toFixed(2)}H-900Z`"
                        />
                    </clipPath>
                </defs>
                <!-- Its light falls on the hub's top while it is in. -->
                <circle
                    r="13"
                    :transform="onFloor(HUB.h)"
                    :fill="`url(#${glow})`"
                    :style="[{ opacity: 0 }, round('scene-pool')]"
                />
                <ellipse
                    :cy="TOP"
                    :rx="rx"
                    :ry="rx / 2"
                    :class="
                        cn(
                            LINE,
                            SHIFT,
                            'fill-muted-foreground/40',
                            active < 0 ? 'text-foreground' : QUIET,
                        )
                    "
                />
                <!-- Clipped at the socket, so the cap goes into the hub and not across it. -->
                <g :clip-path="`url(#${socket})`">
                    <!-- The scene is aria-hidden decoration: plugging the bulb in is a flourish for the pointer, with nothing behind it to reach by keyboard. -->
                    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
                    <g
                        :style="round('scene-travel', 'ease-in-out')"
                        class="cursor-pointer"
                        :data-testid="testId && `${testId}-bulb`"
                        :data-nudged="nudged || undefined"
                        @animationiteration="onIteration"
                        @pointerenter="onBulb"
                        @pointerleave="offBulb"
                        @pointermove.stop
                        @click="plug"
                    >
                        <g :transform="`translate(${BX} ${BY})`">
                            <!-- What the pointer finds: the bulb's box and a little round it. -->
                            <rect
                                :x="BULB_BOX.x - HOVER.reach"
                                :y="BULB_BOX.y - HOVER.reach"
                                :width="BULB_BOX.width + HOVER.reach * 2"
                                :height="BULB_BOX.height + HOVER.reach * 2"
                                fill="transparent"
                            />
                            <g
                                :style="{
                                    transform: `translateY(${nudged ? -HOVER.lift : 0}px)`,
                                    transition: 'transform 0.3s ease',
                                }"
                            >
                                <IsoBulb
                                    class="text-foreground"
                                    :wire="round('scene-turn')"
                                    :spark="
                                        nudged
                                            ? {
                                                  animation: `scene-spark ${HOVER.dwell}ms linear`,
                                              }
                                            : undefined
                                    "
                                />
                            </g>
                        </g>
                    </g>
                </g>
                <!-- The light shows only while the bulb is in, so it stays where the bulb sits then, outside the clip. -->
                <g
                    class="pointer-events-none"
                    :transform="`translate(${BX} ${BY + SINK})`"
                >
                    <IsoBulbLight
                        :light="(ring: number) => round(`scene-lit-${ring}`)"
                    />
                </g>
            </g>
        </svg>
    </div>
</template>
