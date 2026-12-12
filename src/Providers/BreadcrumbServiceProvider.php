<?php

namespace Saucebase\Core\Providers;

use Illuminate\Support\ServiceProvider;
use InterNACHI\Modular\Support\ModuleRegistry;

class BreadcrumbServiceProvider extends ServiceProvider
{
    /**
     * Bootstrap services.
     *
     * Note: Core routes/breadcrumbs.php is automatically loaded by the package.
     * This provider only loads module-specific breadcrumb files.
     */
    public function boot(): void
    {
        // Load module breadcrumbs
        $this->loadModuleBreadcrumbs();
    }

    /**
     * Load breadcrumbs from a file.
     */
    protected function loadBreadcrumbsFrom(string $path): void
    {
        if (file_exists($path)) {
            require $path;
        }
    }

    /**
     * Load breadcrumbs from enabled modules, once per application.
     *
     * Without cached routes, internachi/modular already requires every module's
     * `routes/*.php`, breadcrumbs.php included, so loading it again would register each
     * trail twice. The flag lives in the container, not on this instance or the process:
     * each application (a test, an Octane worker) loads its own trails exactly once.
     */
    protected function loadModuleBreadcrumbs(): void
    {
        if (! $this->app->routesAreCached() || $this->app->bound('saucebase.module-breadcrumbs-loaded')) {
            return;
        }

        $this->app->instance('saucebase.module-breadcrumbs-loaded', true);

        app(ModuleRegistry::class)->modules()->each(function ($module): void {
            $this->loadBreadcrumbsFrom($module->path('routes/breadcrumbs.php'));
        });
    }
}
