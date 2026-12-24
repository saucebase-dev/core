<?php

namespace Saucebase\Core;

use Illuminate\Auth\Middleware\RedirectIfAuthenticated;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\AliasLoader;
use Illuminate\Foundation\DevCommands;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Illuminate\Support\ServiceProvider;
use InterNACHI\Modular\Support\Facades\Modules;
use InterNACHI\Modular\Support\ModularizedCommandsServiceProvider;
use InterNACHI\Modular\Support\ModularServiceProvider;
use InterNACHI\Modular\Support\ModuleRegistry;
use Saucebase\Core\Console\Commands\DemoAccountsCommand;
use Saucebase\Core\Console\Commands\GenerateModuleTypesCommand;
use Saucebase\Core\Console\Commands\InstallCommand;
use Saucebase\Core\Console\Commands\ModuleDisableUpdatesCommand;
use Saucebase\Core\Console\Commands\ModuleEnableUpdatesCommand;
use Saucebase\Core\Console\Commands\ModuleInstallCommand;
use Saucebase\Core\Console\Commands\ModuleRemoveCommand;
use Saucebase\Core\Console\Commands\ModuleSetupCommand;
use Saucebase\Core\Console\Commands\RecipeToModuleCommand;
use Saucebase\Core\Console\Commands\SeedModulesCommand;
use Saucebase\Core\Console\Commands\SyncModuleBoostCommand;
use Saucebase\Core\Console\Commands\SyncModuleTaskfileCommand;
use Saucebase\Core\Console\Commands\TemplateCaptureCommand;
use Saucebase\Core\Console\Commands\TemplateInstallCommand;
use Saucebase\Core\Http\Middleware\HandleAppearance;
use Saucebase\Core\Http\Middleware\HandleInertiaRequests;
use Saucebase\Core\Http\Middleware\HandleLocalization;
use Saucebase\Core\Providers\BreadcrumbServiceProvider;
use Saucebase\Core\Providers\ConfigServiceProvider;
use Saucebase\Core\Providers\FilamentServiceProvider;
use Saucebase\Core\Providers\InertiaServiceProvider;
use Saucebase\Core\Providers\LocalizationServiceProvider;
use Saucebase\Core\Providers\ModalServiceProvider;
use Saucebase\Core\Providers\NavigationServiceProvider;
use Saucebase\Core\Providers\SecurityServiceProvider;
use Saucebase\Core\Providers\SettingsServiceProvider;
use Saucebase\Core\Sitemap\SitemapRegistry;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;
use Symfony\Component\Routing\Exception\RouteNotFoundException;

/**
 * The single provider Laravel discovers for this package.
 *
 * Everything Saucebase adds on top of bare Laravel is registered from here, one
 * sub-provider per concern. Keeping the list explicit rather than scanning a
 * directory means the boot order is readable, which matters: navigation has to be
 * bound before the Inertia middleware shares the tree, and module settings have to
 * be discovered before the settings container registers its bindings.
 */
class CoreServiceProvider extends ServiceProvider
{
    /**
     * Sub-providers, in boot order.
     *
     * @var list<class-string<ServiceProvider>>
     */
    private const PROVIDERS = [
        ConfigServiceProvider::class,
        FilamentServiceProvider::class,
        NavigationServiceProvider::class,
        BreadcrumbServiceProvider::class,
        InertiaServiceProvider::class,
        ModalServiceProvider::class,
        SettingsServiceProvider::class,
        LocalizationServiceProvider::class,
        SecurityServiceProvider::class,
    ];

    public function register(): void
    {
        $this->registerModular();

        foreach (self::PROVIDERS as $provider) {
            $this->app->register($provider);
        }

        $this->app->singleton(SitemapRegistry::class);
        $this->app->singleton(Capabilities::class);
        $this->app->singleton(Home::class);
    }

    /**
     * Migrations and commands load always; publishing is console-only.
     *
     * Laravel only auto-loads commands out of the application's own
     * app/Console/Commands directory, so a command shipped by a package is invisible
     * until it is registered here.
     */
    public function boot(): void
    {
        $this->loadMigrationsFrom(__DIR__.'/../database/migrations');
        $this->registerHttp();
        $this->loadRoutesFrom(__DIR__.'/../routes/web.php');

        // Commands are registered unconditionally, not behind runningInConsole().
        // `Artisan::call()` works from an HTTP request too — the end-to-end suite drives
        // `migrate:fresh` and `modules:seed` that way — and a command that only exists
        // in the console is simply not found there. `commands()` defers through
        // `Artisan::starting()` anyway, so there is nothing to save by guarding it.
        $this->commands([
            GenerateModuleTypesCommand::class,
            InstallCommand::class,
            ModuleDisableUpdatesCommand::class,
            ModuleEnableUpdatesCommand::class,
            ModuleInstallCommand::class,
            ModuleRemoveCommand::class,
            TemplateInstallCommand::class,
            TemplateCaptureCommand::class,
            ModuleSetupCommand::class,
            RecipeToModuleCommand::class,
            SeedModulesCommand::class,
            DemoAccountsCommand::class,
            SyncModuleTaskfileCommand::class,
            SyncModuleBoostCommand::class,
        ]);

        if (! $this->app->runningInConsole()) {
            return;
        }

        // Modules schedule their own work (billing expires checkout sessions, for one), and
        // Laravel's `php artisan dev` runs no scheduler by default, so add one.
        DevCommands::artisan('schedule:work', 'scheduler');

        // Publishing is opt-in ownership, not a duplicate: the migrator keys files by
        // migration name across every registered path, so a published copy replaces
        // core's rather than running alongside it.
        $this->publishes([
            __DIR__.'/../database/migrations' => database_path('migrations'),
        ], 'saucebase-migrations');

        // Brand assets have to be copied, not loaded: the web server reads public/ off
        // disk, so there is no vendor equivalent of loadMigrationsFrom() for them.
        // Publishing is not forced, so an application that has replaced these keeps its
        // own — which is how the app repo and demo/ stay Saucebase-branded.
        $this->publishes([
            __DIR__.'/../public/images' => public_path('images'),
        ], 'saucebase-assets');
    }

    /**
     * Wires core into the HTTP stack, so a plain Laravel app needs nothing in bootstrap/app.php.
     *
     * Groups go through the kernel, not the router: the kernel re-syncs its groups onto
     * the router and would drop anything pushed there directly. Modules register after
     * core, so middleware they append runs after these.
     */
    private function registerHttp(): void
    {
        $kernel = $this->app->make(Kernel::class);

        foreach ([HandleAppearance::class, HandleLocalization::class, HandleInertiaRequests::class] as $middleware) {
            $kernel->appendMiddlewareToGroup('web', $middleware);
        }

        // The theme script sets this cookie in the browser, so the server must read it unencrypted.
        EncryptCookies::except(['appearance']);

        $router = $this->app->make(Router::class);
        $router->aliasMiddleware('role', RoleMiddleware::class);
        $router->aliasMiddleware('permission', PermissionMiddleware::class);
        $router->aliasMiddleware('role_or_permission', RoleOrPermissionMiddleware::class);

        RedirectIfAuthenticated::redirectUsing(fn (Request $request): string => $this->app->make(Home::class)->url($request));

        // Core has no sign-in page: until the application or a module adds a `login`
        // route, a page for signed-in users does not exist for a guest. Laravel and
        // Filament both send guests to route('login'), so this is caught where it fails
        // rather than by replacing a guest redirect the application may have set.
        $this->app->make(ExceptionHandler::class)->renderable(
            fn (RouteNotFoundException $e) => str_contains($e->getMessage(), '[login]') ? abort(404) : null,
        );
    }

    /**
     * Registers internachi/modular by hand, after its config.
     *
     * `ModularServiceProvider::register()` reads `modules_directory` and memoises the
     * path, so it has to see our value first — hence `dont-discover` in composer.json
     * and these lines in this order. Separate them and modules silently resolve
     * against `app-modules/` instead, with no error.
     *
     * Suppressing discovery also drops the facade alias, so it is re-registered here.
     */
    private function registerModular(): void
    {
        $this->mergeConfigFrom(__DIR__.'/../config/app-modules.php', 'app-modules');

        $this->app->register(ModularServiceProvider::class);
        $this->app->register(ModularizedCommandsServiceProvider::class);

        AliasLoader::getInstance()->alias('Modules', Modules::class);

        // Console only: a stray module folder shows up in artisan, Composer scripts and
        // deploys, never first in a web request, which then pays nothing for the check.
        if ($this->app->runningInConsole()) {
            UnloadableModules::refuse($this->app->make(ModuleRegistry::class)->modules());
        }
    }
}
