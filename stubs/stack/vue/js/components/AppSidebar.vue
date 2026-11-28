<script setup lang="ts">
import type { SidebarProps } from '@/components/ui/sidebar/index';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
} from '@/components/ui/sidebar/index';
import type { User } from '@/types';
import type { Navigation } from '@saucebase/core/types';
import { hasGlobalComponent } from '@saucebase/vue/lib/globalComponents';
import { usePage } from '@inertiajs/vue3';
import { computed } from 'vue';
import AppBrand from './AppBrand.vue';
import GlobalComponents from './GlobalComponents.vue';
import NavGroup from './ui/saucebase/navigation/NavGroup.vue';
import NavUser from './ui/saucebase/navigation/NavUser.vue';

withDefaults(defineProps<SidebarProps>(), {
    collapsible: 'icon',
    variant: 'inset',
    class: 'bg-transparent',
});

const page = usePage();
const navigation = computed(
    () => page.props.navigation as Navigation | undefined,
);

// Always show main navigation in main sidebar
const items = computed(() => navigation.value?.main || []);
const userItems = computed(() => navigation.value?.user || []);
const secondaryItems = computed(() => navigation.value?.secondary || []);
const user = computed(
    () => (page.props.auth as { user?: User } | undefined)?.user,
);

// A module may own this block instead. Registration happens at import time, so this is
// settled before the first render.
const brandIsClaimed = hasGlobalComponent('dashboard::sidebar.brand');
</script>

<template>
    <Sidebar
        :side="side"
        :variant="variant"
        :collapsible="collapsible"
        data-sidebar="sidebar"
    >
        <SidebarHeader data-testid="sidebar-header">
            <GlobalComponents
                v-if="brandIsClaimed"
                position="dashboard::sidebar.brand"
            />
            <AppBrand v-else />
        </SidebarHeader>

        <SidebarContent data-sidebar="content">
            <GlobalComponents position="dashboard::sidebar.start" />
            <NavGroup :items="items" />
            <!-- Between the nav and the bottom links: a module's own list (chat history). -->
            <GlobalComponents position="dashboard::sidebar.content" />
            <!-- Held at the bottom together, so the end slot stays there with no bottom links. -->
            <div class="mt-auto flex flex-col gap-2">
                <NavGroup :items="secondaryItems" />
                <GlobalComponents position="dashboard::sidebar.end" />
            </div>
        </SidebarContent>

        <SidebarFooter>
            <NavUser v-if="user" :user="user" :items="userItems" />
        </SidebarFooter>
    </Sidebar>
</template>
