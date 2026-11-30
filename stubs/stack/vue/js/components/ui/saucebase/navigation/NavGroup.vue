<script setup lang="ts">
import { SidebarGroup, SidebarMenu } from '@/components/ui/sidebar';
import type { MenuItem } from '@saucebase/core/types';
import NavItem from './NavItem.vue';

defineProps<{
    items: MenuItem[];
}>();
</script>

<template>
    <!-- No links, no group: an empty one keeps its padding and pushes the next block down. -->
    <SidebarGroup v-if="items.length">
        <SidebarMenu>
            <NavItem
                v-for="item in items"
                :key="item.id || item.title"
                :item="item"
            />
        </SidebarMenu>
    </SidebarGroup>
</template>
