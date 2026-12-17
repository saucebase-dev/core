<script setup lang="ts">
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@vueuse/core';
import { computed, onMounted, reactive, ref, watch } from 'vue';

/**
 * One word of a sentence, typed: written letter by letter with a cursor after it,
 * kept a while, deleted, and the next word written. Screen readers hear the first
 * word only, and readers who asked for less motion see it stay.
 */
const props = withDefaults(
    defineProps<{
        words: string[];
        /** Stops on a whole word: the one being written, or the next if one is being deleted. */
        paused?: boolean;
        /** How long each word stays once written. */
        seconds?: number;
        /** Keeps room for the longest word, so what stands round it never moves. */
        reserve?: boolean;
        class?: string;
    }>(),
    { paused: false, seconds: 1.6, reserve: false, class: undefined },
);

// How long a letter takes to come and to go, in milliseconds.
const TYPE = 90;
const ERASE = 45;

const calm = useMediaQuery('(prefers-reduced-motion: reduce)');
// Which word, how many of its letters show, and whether they are being deleted.
const state = reactive({
    index: 0,
    shown: props.words[0].length,
    erasing: false,
});
const word = computed(() => props.words[state.index]);
const longest = computed(() =>
    props.words.reduce((a, b) => (b.length > a.length ? b : a), ''),
);

// Typing starts in the browser: the server renders the first word whole, and has no timers.
const mounted = ref(false);
onMounted(() => (mounted.value = true));

watch(
    () => [
        mounted.value,
        calm.value,
        props.paused,
        state.index,
        state.shown,
        state.erasing,
    ],
    (_, __, onCleanup) => {
        const full = state.shown === word.value.length;

        // A pause waits for a whole word: one half written or half deleted is finished first.
        if (
            !mounted.value ||
            calm.value ||
            (props.paused && full && !state.erasing)
        )
            return;

        // A written word stays; otherwise the next letter comes or goes.
        let wait = full ? props.seconds * 1000 : TYPE;
        if (state.erasing) wait = ERASE;

        const timer = window.setTimeout(() => {
            if (!state.erasing) {
                if (full) state.erasing = true;
                else state.shown++;
            } else if (state.shown > 0) {
                state.shown--;
            } else {
                state.index = (state.index + 1) % props.words.length;
                state.erasing = false;
            }
        }, wait);

        onCleanup(() => window.clearTimeout(timer));
    },
    { immediate: true },
);
</script>

<template>
    <span class="sr-only">{{ words[0] }}</span>
    <span
        :class="
            cn(
                'whitespace-nowrap',
                reserve && 'inline-grid text-left',
                props.class,
            )
        "
        aria-hidden="true"
    >
        <span v-if="reserve" class="invisible col-start-1 row-start-1">
            {{ longest }}<span class="sb-cursor" />
        </span>
        <span class="col-start-1 row-start-1"
            >{{ word.slice(0, state.shown) }}<span class="sb-cursor"
        /></span>
    </span>
</template>

<style>
/* The cursor: a bar after the last letter, a little apart, in the text's own colour. It blinks, with no fade. */
.sb-cursor {
    display: inline-block;
    width: 0.06em;
    height: 0.8em;
    margin-left: 0.14em;
    translate: 0 0.08em;
    background: color-mix(in oklab, var(--foreground) 80%, transparent);
    animation: sb-cursor-blink 1s steps(1) infinite;
}
@keyframes sb-cursor-blink {
    50% {
        opacity: 0;
    }
}
@media (prefers-reduced-motion: reduce) {
    .sb-cursor {
        animation: none;
    }
}
</style>
