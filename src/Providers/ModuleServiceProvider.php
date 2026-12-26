<?php

namespace Saucebase\Core\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use InterNACHI\Modular\Support\ModuleRegistry;
use Saucebase\Core\CoreServiceProvider;

abstract class ModuleServiceProvider extends ServiceProvider
{
    /**
     * Provider classes to register.
     *
     * @var string[]
     */
    protected array $providers = [];

    final protected function moduleName(): string
    {
        return app(ModuleRegistry::class)->moduleForClass(static::class)->name;
    }

    /**
     * Boot the application events.
     */
    public function boot(): void
    {
        // TODO: remove once https://github.com/InterNACHI/modular/pull/117 is merged —
        // internachi currently only discovers lang/ inside resources/, but modules keep it at root.
        $this->registerTranslations();
        $this->registerPublicAssets();
        $this->registerTestMigrations();
        $this->shareInertiaData();
    }

    /**
     * Register the service providers.
     */
    public function register(): void
    {
        // Laravel registers discovered packages alphabetically, so a module named
        // before "core" gets here first and moduleName() would find no registry.
        // Registering an already-registered provider is a no-op.
        $this->app->register(CoreServiceProvider::class);

        // Config is merged here rather than in boot() because every register() runs
        // before any boot(): a provider that reads a module's config while booting —
        // Filament resolving its panels, for one — would otherwise race the merge and
        // see nothing.
        $this->registerConfig();

        foreach ($this->providers as $provider) {
            $this->app->register($provider);
        }
    }

    protected function registerTranslations(): void
    {
        $langPath = module_path($this->moduleName(), 'lang');

        if (is_dir($langPath)) {
            $this->loadTranslationsFrom($langPath, $this->moduleName());
        }
    }

    /**
     * Register config.
     */
    protected function registerConfig(): void
    {
        $configPath = 'config/config.php';

        if (! file_exists(module_path($this->moduleName(), $configPath))) {
            return;
        }

        $this->publishes([module_path($this->moduleName(), $configPath) => config_path($this->moduleName().'.php')], $configPath);
        $this->mergeConfigFrom(module_path($this->moduleName(), $configPath), $this->moduleName());
    }

    /**
     * Tables for test-only models, migrated with the rest so a test never runs DDL inside
     * its transaction (on MySQL that commits it).
     */
    protected function registerTestMigrations(): void
    {
        $path = module_path($this->moduleName(), 'tests/Support/migrations');

        if ($this->app->runningUnitTests() && is_dir($path)) {
            $this->loadMigrationsFrom($path);
        }
    }

    protected function registerPublicAssets(): void
    {
        $assetsPath = module_path($this->moduleName(), 'resources/assets');

        if (is_dir($assetsPath)) {
            $this->publishes(
                [$assetsPath => public_path('modules/'.Str::kebab($this->moduleName()))],
                // Its own tag too, so installing one module leaves the others' files alone.
                ['module-assets', 'module-assets-'.Str::kebab($this->moduleName())]
            );
        }
    }

    /**
     * Fully replace a config key with a module config file.
     *
     * Unlike mergeConfigFrom, this overwrites the entire key,
     * avoiding array-merge issues with numeric-keyed arrays.
     */
    protected function replaceConfig(string $path, string $key): void
    {
        $this->app->make('config')->set($key, require module_path($this->moduleName(), $path));
    }

    /**
     * Share Inertia data globally.
     */
    protected function shareInertiaData(): void {}
}
