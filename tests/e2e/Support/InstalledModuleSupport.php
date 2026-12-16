<?php

namespace Tests\Support;

use InterNACHI\Modular\Support\ModuleConfig;
use InterNACHI\Modular\Support\ModuleRegistry;

/**
 * A module the app has, as far as the welcome page can tell: its name in the registry, which
 * the page reads from the `modules` prop. No files. For the E2E only.
 */
class InstalledModuleSupport
{
    /**
     * A boot function (`laravel.registerBootFunction`). Those run before the providers boot, so
     * the name is added once the app has booted: Modular would otherwise load the module's files.
     */
    public static function blog(): void
    {
        app()->booted(function (): void {
            $modules = app(ModuleRegistry::class)->modules();

            if (! $modules->has('blog')) {
                $modules->put('blog', new ModuleConfig(
                    'blog',
                    base_path('modules/blog'),
                    collect([base_path('modules/blog/src') => 'Modules\\Blog\\']),
                ));
            }
        });
    }
}
