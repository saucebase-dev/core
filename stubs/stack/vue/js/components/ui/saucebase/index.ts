import { useModules } from '@saucebase/vue/composables/useModules';
import { trans } from 'laravel-vue-i18n';
import { computed, onMounted, ref, type Component } from 'vue';

import {
    Blocks,
    BotMessageSquare,
    CreditCard,
    Hourglass,
    Lightbulb,
    LockKeyhole,
    Map,
    Megaphone,
    Newspaper,
    Palette,
} from '@lucide/vue';

/**
 * Where the welcome page reads the modules from: Saucebase's public catalog, so a new module
 * or a changed word shows in every app without a release of core. Point it at a local copy
 * of the site with `VITE_SAUCEBASE_CATALOG_URL` (read when the frontend is built).
 */
export const CATALOG_URL: string =
    import.meta.env.VITE_SAUCEBASE_CATALOG_URL ??
    'https://catalog.saucebase.dev/v1.json';

/** A screenshot in both themes, by full address. */
export interface Screenshot {
    light: string;
    dark: string;
    caption: string | null;
}

/**
 * One item of the catalog, v1 (https://catalog.saucebase.dev/schema/v1.json). Fields are only
 * ever added to v1, and new values of `type` and `access` may come: those are skipped here.
 */
export interface CatalogItem {
    type: string;
    /** The Composer package, the item's id. */
    package: string;
    publisher: string;
    slug: string;
    access: string;
    title: string;
    tagline: string;
    /** A Lucide icon's name, in kebab case. */
    icon: string | null;
    frameworks: string[];
    features: string[];
    requires: string[];
    docs: string | null;
    /** Its page on saucebase.dev. */
    url: string;
    /** In order; the first is the cover. */
    screenshots: Screenshot[];
}

export interface Module {
    id: string;
    title: string;
    tagline: string;
    icon: Component;
    features: string[];
    /** The commands that install it, one a line. */
    install: string;
    /** The commands that update it once installed, one a line. */
    update: string;
    docs: string | null;
    url: string | null;
    screenshots: Screenshot[];
    /** Whether the app already has it. */
    added: boolean;
    badge: { label: string; class: string } | null;
}

// The icons the site's modules use. A name not here gets a plain block until core knows it.
const ICONS: Record<string, Component> = {
    'bot-message-square': BotMessageSquare,
    'credit-card': CreditCard,
    hourglass: Hourglass,
    'lock-keyhole': LockKeyhole,
    map: Map,
    megaphone: Megaphone,
    newspaper: Newspaper,
    palette: Palette,
};

/** Only links on https: a link from the catalog lands in the user's app. */
const secure = (url: string | null) =>
    url?.startsWith('https://') ? url : null;

/** A module from the catalog, marked when the app already has it. */
export function toModule(item: CatalogItem, added: boolean): Module {
    return {
        id: item.slug,
        title: item.title,
        tagline: item.tagline,
        icon: (item.icon && ICONS[item.icon]) || Blocks,
        features: item.features,
        // Built here, not read from the catalog: the app knows how it installs a module.
        // The module's frontend is built with the app's, so the build follows the install.
        install: `php artisan saucebase:module-install ${item.slug}\nnpm install && npm run build`,
        // As the docs say: the new code, then its new patches, migrations and data, then the build.
        update: `composer update ${item.package}\nphp artisan saucebase:module-setup ${item.slug}\nnpm install && npm run build`,
        docs: secure(item.docs),
        url: secure(item.url),
        screenshots: item.screenshots ?? [],
        added,
        badge: added
            ? {
                  label: trans('Added'),
                  class: 'border border-success/40 text-success',
              }
            : null,
    };
}

/** The card that invites the user to build a module of their own. It is the app's, not the site's. */
export function customModule(): Module {
    return {
        id: 'custom',
        title: trans('Your Module'),
        tagline: trans(
            'Build your own module with one Artisan command. The code lives in your repo, yours to change.',
        ),
        icon: Lightbulb,
        added: false,
        features: [
            trans('Single Command'),
            trans('Full Ownership'),
            trans('Any Stack'),
            trans('Copy & Own'),
        ],
        install: 'php artisan saucebase:recipe MyAmazingModuleIdea',
        update: 'php artisan saucebase:recipe MyAmazingModuleIdea',
        docs: 'https://docs.saucebase.dev/core/modules/',
        url: null,
        screenshots: [],
        badge: {
            label: trans('FOCUS HERE'),
            class: 'bg-primary text-primary-foreground',
        },
    };
}

/** The items this page can show: public modules. A new type or access is skipped, not guessed at. */
const isModule = (item: CatalogItem) =>
    item.type === 'module' && item.access === 'public';

/**
 * The modules the welcome page shows: the catalog's, read in the browser once the page is
 * up, so the server never waits on it. `failed` is set when the catalog can't be reached in
 * 5 seconds, or answers with something that isn't a catalog.
 */
export function useModuleList(url = CATALOG_URL) {
    const { has } = useModules();
    const items = ref<CatalogItem[] | null>(null);
    const failed = ref(false);

    onMounted(() =>
        fetch(url, { signal: AbortSignal.timeout(5000) })
            .then((response) =>
                response.ok ? response.json() : Promise.reject(response),
            )
            .then((data: { items?: unknown }) =>
                Array.isArray(data?.items)
                    ? (items.value = (data.items as CatalogItem[]).filter(
                          isModule,
                      ))
                    : Promise.reject(data),
            )
            .catch(() => (failed.value = true)),
    );

    return {
        /** The catalog's modules; null until they arrive. */
        modules: computed(
            () =>
                items.value?.map((item) =>
                    // Installed modules are known by name only: a namesake from another publisher isn't one.
                    toModule(
                        item,
                        item.publisher === 'saucebase' && has(item.slug),
                    ),
                ) ?? null,
        ),
        failed,
    };
}

export { default as CopyField } from './CopyField.vue';
export { default as DangerZone } from './DangerZone.vue';
export { default as EmptyState } from './EmptyState.vue';
export { default as ModuleCard } from './ModuleCard.vue';
export { default as ModuleModal } from './ModuleModal.vue';
export { default as ModuleScreenshots } from './ModuleScreenshots.vue';
export { default as PageHero } from './PageHero.vue';
export { default as RotatingWord } from './RotatingWord.vue';
export { default as ModuleScene } from './scene/ModuleScene.vue';
export type { SceneSlot } from './scene/scene';
