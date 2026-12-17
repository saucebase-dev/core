<script setup lang="ts">
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { ArrowUpRight, BookOpen, Check } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import CopyField from './CopyField.vue';
import type { Module } from './index';
import ModuleScreenshots from './ModuleScreenshots.vue';

const props = defineProps<{ selectedMod: Module | null }>();
const emit = defineEmits<{ close: [] }>();

// An installed module is updated, not installed again.
const commands = computed(() =>
    props.selectedMod
        ? (props.selectedMod.added
              ? props.selectedMod.update
              : props.selectedMod.install
          ).split('\n')
        : [],
);

// Seven fit without scrolling; more wait behind See all.
const SHOWN = 7;
const expanded = ref(false);
watch(
    () => props.selectedMod?.id,
    () => (expanded.value = false),
);
const features = computed(() => {
    const all = props.selectedMod?.features ?? [];
    return expanded.value || all.length <= SHOWN ? all : all.slice(0, SHOWN);
});
</script>

<template>
    <Dialog
        :open="selectedMod !== null"
        @update:open="(open) => !open && emit('close')"
    >
        <DialogContent
            v-if="selectedMod"
            class="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto sm:max-w-2xl"
        >
            <slot name="before" />

            <DialogHeader class="gap-3">
                <div class="flex items-center gap-3">
                    <div
                        class="bg-muted text-foreground flex size-10 shrink-0 items-center justify-center rounded-lg"
                    >
                        <component
                            :is="selectedMod.icon"
                            class="size-5"
                            aria-hidden="true"
                        />
                    </div>
                    <DialogTitle class="text-xl">
                        {{ selectedMod.title }}
                    </DialogTitle>
                    <Badge
                        v-if="selectedMod.added"
                        class="border-success/40 text-success bg-transparent"
                    >
                        {{ $t('Installed') }}
                    </Badge>
                </div>
                <DialogDescription class="text-base leading-relaxed">
                    {{ selectedMod.tagline }}
                </DialogDescription>
            </DialogHeader>

            <ModuleScreenshots
                v-if="selectedMod.screenshots.length"
                :title="selectedMod.title"
                :screenshots="selectedMod.screenshots"
            />

            <div class="flex flex-col gap-2">
                <ul
                    id="module-features"
                    :aria-label="$t('Features')"
                    class="flex flex-col gap-2 text-sm"
                >
                    <li
                        v-for="feature in features"
                        :key="feature"
                        class="flex items-start gap-2"
                    >
                        <Check
                            class="text-success mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                        />
                        {{ feature }}
                    </li>
                </ul>
                <Button
                    v-if="selectedMod.features.length > SHOWN"
                    variant="link"
                    size="sm"
                    class="text-link self-start px-0"
                    aria-controls="module-features"
                    :aria-expanded="expanded"
                    @click="expanded = !expanded"
                >
                    {{
                        expanded
                            ? $t('Show fewer')
                            : $t('See all :count features', {
                                  count: String(selectedMod.features.length),
                              })
                    }}
                </Button>
            </div>

            <!-- One field a command, in the order they run. -->
            <div class="flex flex-col gap-2">
                <p class="text-muted-foreground text-sm font-medium">
                    {{
                        !selectedMod.url
                            ? $t('Create one in your app')
                            : selectedMod.added
                              ? $t('Update it in your app')
                              : $t('Run in your app')
                    }}
                </p>
                <CopyField
                    v-for="(command, step) in commands"
                    :key="command"
                    :value="command"
                    :test-id="`module-install-command-${step}`"
                    :label="
                        $t('Command :step of :count', {
                            step: String(step + 1),
                            count: String(commands.length),
                        })
                    "
                    class="font-mono"
                />
            </div>

            <DialogFooter class="gap-2">
                <Button v-if="selectedMod.url" variant="outline" as-child>
                    <a :href="selectedMod.url">
                        {{ $t('More on saucebase.dev') }}
                        <ArrowUpRight aria-hidden="true" />
                    </a>
                </Button>
                <Button v-if="selectedMod.docs" as-child>
                    <a :href="selectedMod.docs">
                        <BookOpen aria-hidden="true" />
                        {{ $t('Documentation') }}
                    </a>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
