<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';

const title = 'Dashboard';
</script>

<template>
    <AppLayout :title="$t(title)" :breadcrumbs="[{ title: $t(title) }]">
        <!-- Placeholders, as in Laravel's starter kits: this page is yours to fill. -->
        <div class="flex flex-1 flex-col gap-4 p-6" data-testid="dashboard">
            <div class="grid auto-rows-min gap-4 md:grid-cols-3">
                <div
                    v-for="n in 3"
                    :key="n"
                    class="bg-muted/50 border-foreground/15 aspect-video rounded-xl border border-dashed"
                />
            </div>
            <div
                class="bg-muted/50 border-foreground/15 h-40 rounded-xl border border-dashed"
            />
        </div>
    </AppLayout>
</template>
