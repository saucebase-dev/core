<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { ref } from 'vue';
import type { Screenshot } from './index';

const props = defineProps<{ title: string; screenshots: Screenshot[] }>();

const track = ref<HTMLElement | null>(null);
const current = ref(0);

// Native scroll snapping does the sliding: swipe, trackpad and keys work without a library.
// The scroll alone sets `current`: setting it here too made the count flick back
// while the smooth scroll was still short of halfway.
function go(index: number) {
    const el = track.value;
    if (!el) return;
    el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
}

function onScroll() {
    const el = track.value;
    if (el?.clientWidth)
        current.value = Math.round(el.scrollLeft / el.clientWidth);
}

const alt = (n: number) =>
    props.screenshots[n].caption ??
    `${props.title}, ${n + 1} / ${props.screenshots.length}`;
</script>

<template>
    <section
        :aria-label="$t('Screenshots of :title', { title })"
        aria-roledescription="carousel"
        class="flex flex-col gap-2"
    >
        <div class="relative">
            <div
                ref="track"
                tabindex="0"
                class="bg-muted flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded-lg border"
                @scroll.passive="onScroll"
            >
                <figure
                    v-for="(shot, n) in screenshots"
                    :key="shot.light"
                    role="group"
                    aria-roledescription="slide"
                    :aria-label="`${n + 1} / ${screenshots.length}`"
                    :aria-hidden="n !== current"
                    class="relative w-full shrink-0 snap-center"
                >
                    <!-- The one for the app's theme; the other isn't loaded while hidden. -->
                    <img
                        :src="shot.light"
                        :alt="alt(n)"
                        loading="lazy"
                        class="aspect-[16/10] w-full object-cover object-top dark:hidden"
                    />
                    <img
                        :src="shot.dark"
                        :alt="alt(n)"
                        loading="lazy"
                        class="hidden aspect-[16/10] w-full object-cover object-top dark:block"
                    />
                    <!-- Two layers, so hover can fade the gradient into a solid bar (a gradient can't transition).
                         The solid one starts 12px down: the same padding above the text as below.
                         No backdrop blur: Chrome lets a backdrop filter escape the track's rounded corners. -->
                    <figcaption
                        v-if="shot.caption"
                        class="absolute inset-x-0 bottom-0 isolate px-3 pt-6 pb-3 text-sm text-white before:absolute before:inset-0 before:-z-10 before:bg-linear-to-t before:from-black/70 before:to-transparent before:transition-opacity before:duration-300 after:absolute after:inset-x-0 after:top-3 after:bottom-0 after:-z-10 after:bg-black/70 after:opacity-0 after:transition-opacity after:duration-300 hover:before:opacity-0 hover:after:opacity-100"
                    >
                        {{ shot.caption }}
                    </figcaption>
                </figure>
            </div>

            <!-- shadcn's carousel arrows (base style), on the image rather than outside the modal. -->
            <template v-if="screenshots.length > 1">
                <Button
                    variant="outline"
                    size="icon-sm"
                    class="absolute inset-y-0 left-3 my-auto touch-manipulation rounded-full"
                    :aria-label="$t('Previous screenshot')"
                    :disabled="current === 0"
                    @click="go(current - 1)"
                >
                    <ChevronLeft aria-hidden="true" />
                </Button>
                <Button
                    variant="outline"
                    size="icon-sm"
                    class="absolute inset-y-0 right-3 my-auto touch-manipulation rounded-full"
                    :aria-label="$t('Next screenshot')"
                    :disabled="current === screenshots.length - 1"
                    @click="go(current + 1)"
                >
                    <ChevronRight aria-hidden="true" />
                </Button>
            </template>
        </div>

        <p
            v-if="screenshots.length > 1"
            class="text-muted-foreground text-center text-sm tabular-nums"
        >
            {{ current + 1 }} / {{ screenshots.length }}
        </p>
    </section>
</template>
