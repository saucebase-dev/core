<script setup lang="ts">
import { cn } from '@/lib/utils';
import type { StyleValue } from 'vue';
import {
    CAP_BASE,
    BULB_CAP,
    CY,
    cylinder,
    glass,
    n,
    R,
    RINGS,
    WIRE,
} from './bulb';
import { CREASE, LINE } from './lines';

/**
 * A light bulb in the scene's isometric line style, standing on the origin: a
 * round glass that narrows into a banded base, and a filament that rises from the
 * base and forks at the top. A bulb looks the same from every side, so a turn
 * shows only in its filament: `wire` is the style that turns it. Its light is
 * apart, in IsoBulbLight.
 */
defineProps<{
    /** The filament's style: an animation of its shape turns it. */
    wire?: StyleValue;
    /** The spark's style: an animation of its opacity makes the unplugged bulb blink. Off without one. */
    spark?: StyleValue;
}>();

const parts = [
    cylinder(CAP_BASE.r * 0.9, -2.6, 0, CAP_BASE.tip),
    cylinder(CAP_BASE.r, 0, CAP_BASE.band),
    cylinder(CAP_BASE.r, CAP_BASE.band, BULB_CAP.top),
];
const shell = glass();
const THICK = cn(LINE, 'fill-none [--line:2]');
</script>

<template>
    <g>
        <template v-for="(part, index) in parts" :key="index">
            <path :d="part.outline" :class="LINE" />
            <path :d="part.crease" :class="CREASE" />
        </template>
        <!-- The glass stands on the base and covers its top. -->
        <path :d="shell.outline" :class="LINE" />
        <!-- The far edge of the base's top, faint: seen through the glass. -->
        <path :d="shell.through" :class="CREASE" />
        <path :d="WIRE" :class="THICK" :style="wire" />
        <!-- A spark, for a bulb that is not plugged in: the light's first ring and the filament, yellow. -->
        <g :style="[{ opacity: 0 }, spark]" data-spark>
            <circle
                :cy="n(CY)"
                :r="n(R * RINGS[0].size)"
                class="fill-amber-300 stroke-none"
                :fill-opacity="RINGS[0].opacity"
            />
            <path :d="WIRE" :class="cn(THICK, 'text-amber-500')" />
        </g>
    </g>
</template>
