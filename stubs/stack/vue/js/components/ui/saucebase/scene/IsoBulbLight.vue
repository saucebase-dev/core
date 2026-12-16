<script setup lang="ts">
import { cn } from '@/lib/utils';
import type { StyleValue } from 'vue';
import { CY, n, R, RINGS, WIRE } from './bulb';
import { LINE } from './lines';

/**
 * The bulb's light, drawn where the bulb stands: rings of see-through yellow round
 * the glass's middle, so the middle, under all of them, is the deepest, and the
 * filament lit over them. Apart from the bulb so that whoever clips the bulb does
 * not clip its light. `light` gives each ring the animation that fades it in and out.
 */
defineProps<{ light: (ring: number) => StyleValue }>();

const THICK = cn(LINE, 'fill-none [--line:2]');
// The filament again, over the rings: yellow with the first ring, nearly white once the last is on.
const WIRES = [
    [0, 'text-amber-500'],
    [RINGS.length - 1, 'text-yellow-50'],
] as const;
</script>

<template>
    <g
        v-for="({ size, opacity }, ring) in RINGS"
        :key="ring"
        :style="[{ opacity: 0 }, light(ring)]"
        :data-ring="ring"
    >
        <circle
            :cy="n(CY)"
            :r="n(R * size)"
            class="fill-amber-300 stroke-none"
            :fill-opacity="opacity"
        />
    </g>
    <path
        v-for="[ring, colour] in WIRES"
        :key="`wire-${ring}`"
        :d="WIRE"
        :class="cn(THICK, colour)"
        :style="[{ opacity: 0 }, light(ring)]"
    />
</template>
