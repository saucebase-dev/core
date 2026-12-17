<script setup lang="ts">
import { computed } from 'vue';
import { boxPaths, CREASE, LINE } from './lines';

/**
 * A box with rounded corners standing at (x, y) on the floor, from height z up
 * by h. Drawn as Hairline draws a solid: one outline round the whole of it, and
 * one fainter crease where its top meets its walls.
 */
const props = defineProps<{
    x?: number;
    y?: number;
    z?: number;
    hx: number;
    hy: number;
    h: number;
    r: number;
}>();

const paths = computed(() => boxPaths(props));
</script>

<template>
    <g>
        <path :d="paths.outline" :class="LINE" />
        <path :d="paths.crease" :class="CREASE" />
    </g>
</template>
