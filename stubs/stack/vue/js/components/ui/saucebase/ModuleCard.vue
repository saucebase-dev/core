<script setup lang="ts">
import type { Module } from './index';

defineProps<{ module: Module; index: number }>();
const emit = defineEmits<{ select: [module: Module] }>();
</script>

<template>
    <div
        data-card
        :data-testid="`module-card-${module.id}`"
        class="group/card bg-card text-card-foreground animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:border-border-strong relative flex flex-col gap-3 rounded-xl border p-5 shadow-xs transition-[border-color,box-shadow] duration-200 select-none hover:shadow-sm"
        :style="{ animationDelay: `${index * 40}ms` }"
    >
        <div class="flex items-start justify-between gap-3">
            <div
                class="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-lg"
            >
                <component
                    :is="module.icon"
                    class="size-[18px]"
                    aria-hidden="true"
                />
            </div>
            <span
                v-if="module.badge"
                class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                :class="module.badge.class"
            >
                {{ module.badge.label }}
            </span>
        </div>

        <!-- The button stretches over the whole card, so the card is one native control. -->
        <button
            type="button"
            class="focus-visible:after:ring-ring/50 cursor-pointer text-left text-[15px] leading-tight font-semibold outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3"
            @click="emit('select', module)"
        >
            {{ module.title }}
        </button>
        <p class="text-muted-foreground line-clamp-2 text-[13px] leading-snug">
            {{ module.tagline }}
        </p>
    </div>
</template>
