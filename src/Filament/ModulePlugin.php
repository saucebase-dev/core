<?php

namespace Saucebase\Core\Filament;

use Filament\Panel;
use InterNACHI\Modular\Support\ModuleRegistry;

trait ModulePlugin
{
    public function register(Panel $panel): void
    {
        // Read from the module's own composer.json: a folder (release-notes) and its
        // namespace (ReleaseNotes) can't be derived from one name by changing its case.
        $module = app(ModuleRegistry::class)->moduleForClass(static::class);
        $appPath = $module->path('src');
        $baseNamespace = rtrim($module->namespace(), '\\');

        $useClusters = config('filament.modules.clusters.enabled', false);

        $panel->discoverPages(
            in: $appPath.DIRECTORY_SEPARATOR.'Filament'.DIRECTORY_SEPARATOR.'Pages',
            for: $baseNamespace.'\\Filament\\Pages'
        );
        $panel->discoverResources(
            in: $appPath.DIRECTORY_SEPARATOR.'Filament'.DIRECTORY_SEPARATOR.'Resources',
            for: $baseNamespace.'\\Filament\\Resources'
        );
        $panel->discoverWidgets(
            in: $appPath.DIRECTORY_SEPARATOR.'Filament'.DIRECTORY_SEPARATOR.'Widgets',
            for: $baseNamespace.'\\Filament\\Widgets'
        );

        $panel->discoverLivewireComponents(
            in: $appPath.DIRECTORY_SEPARATOR.'Livewire',
            for: $baseNamespace.'\\Livewire'
        );

        if ($useClusters) {
            $panel->discoverClusters(
                in: $appPath.DIRECTORY_SEPARATOR.'Filament'.DIRECTORY_SEPARATOR.'Clusters',
                for: $baseNamespace.'\\Filament\\Clusters',
            );
        }

        $this->afterRegister($panel);
    }

    public static function make(): static
    {
        return app(static::class);
    }

    public static function get(): static
    {
        /** @var static $plugin */
        $plugin = filament(app(static::class)->getId());

        return $plugin;
    }

    public function afterRegister(Panel $panel)
    {
        // override this to implement additional logic
    }

    /**
     * `Filament\Contracts\Plugin` requires this, and most modules have nothing to put in
     * it — it is where navigation groups get registered, and a module with a single
     * top-level page needs no group. Defaulting it here means dropping a group is a
     * deletion rather than a swap for an empty method.
     */
    public function boot(Panel $panel): void
    {
        // override this to implement additional logic
    }
}
