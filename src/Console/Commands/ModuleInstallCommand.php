<?php

namespace Saucebase\Core\Console\Commands;

use Composer\Semver\Semver;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;
use Saucebase\Core\Console\Traits\InstallsSaucebasePackages;
use Saucebase\Core\Support\DependencyOrder;
use Symfony\Component\Process\Process as SymfonyProcess;

use function Laravel\Prompts\confirm;
use function Laravel\Prompts\multiselect;

/**
 * Adds modules to an existing application: requires them, then runs
 * `saucebase:module-setup` in a new process, which is the first to load them.
 */
class ModuleInstallCommand extends Command
{
    use InstallsSaucebasePackages;

    protected $signature = 'saucebase:module-install
                            {modules?* : Module names (billing). Omit to pick from a list}
                            {--state= : Also seed a state (showcase: sample content)}
                            {--force : Seed in production without asking}
                            {--set=* : Configure a module, module.key=value (tenancy.mode=subdomain, auth.registration_enabled=false)}';

    protected $description = 'Install Saucebase modules into this application';

    public function handle(): int
    {
        $modules = $this->argument('modules') ?: ($this->input->isInteractive() ? $this->pick() : []);

        if ($modules === null) {
            $this->components->info('Every available module is already installed.');

            return self::SUCCESS;
        }

        if ($modules === []) {
            $this->components->error('Name the modules to install: php artisan saucebase:module-install billing');

            return self::FAILURE;
        }

        $packages = array_map(fn (string $name) => "saucebase/{$name}", $modules);

        $locked = $this->lockedModules();

        if (($failed = $this->requirePackages($packages)) !== null) {
            if ($this->coreConflict !== null && $this->input->isInteractive()) {
                return $this->installWithNewerCore($modules, $this->coreConflict);
            }

            $this->components->error("Composer could not install the modules. {$failed}");

            return self::FAILURE;
        }

        // A module another one requires (api-tokens needs auth) arrives with it, and each is
        // set up after the modules it requires, so their patches and tables exist first.
        $after = $this->lockedModules();
        $modules = DependencyOrder::sort([
            ...array_diff(array_keys($after), array_keys($locked)),
            ...$modules,
        ], $after);

        $force = (bool) $this->option('force');

        if (! $this->runSetup($modules, null, $force)) {
            return self::FAILURE;
        }

        // Last, in a process of its own, as template-install does: setup patches models
        // (api-tokens adds HasApiTokens to User) in a process that already loaded them.
        $state = $this->option('state');

        return $state === null || $this->seedState($modules, $state, $force) ? self::SUCCESS : self::FAILURE;
    }

    /**
     * Updates core, then starts again in a new process: this one has loaded the old core.
     *
     * @param  string[]  $modules
     * @param  array{package: string, constraint: string, installed: string}  $conflict
     */
    private function installWithNewerCore(array $modules, array $conflict): int
    {
        $this->components->warn("{$conflict['package']} needs saucebase/core {$conflict['constraint']}, and this app has {$conflict['installed']}.");

        // No is the default: a prompt without a terminal answers itself with it.
        if (! confirm('Update core too?', false)) {
            $this->components->info('Nothing was changed. To update core yourself: composer '.implode(' ', self::UPDATE_CORE));

            return self::FAILURE;
        }

        if (($failed = $this->updateCore()) !== null) {
            $this->components->error("Composer could not update saucebase/core. {$failed}");

            return self::FAILURE;
        }

        // Without this, the new process would only ask the same question again.
        $core = (string) $this->lockedCore();

        if ($core === $conflict['installed'] || ! Semver::satisfies($core, $conflict['constraint'])) {
            $this->components->error("{$core} is the newest core this app's composer.json and other packages allow. To see why: composer why-not saucebase/core \"{$conflict['constraint']}\"");

            return self::FAILURE;
        }

        $state = $this->option('state');

        return Process::path(base_path())->forever()->tty(SymfonyProcess::isTtySupported())
            ->run([
                PHP_BINARY, 'artisan', 'saucebase:module-install', ...$modules,
                ...($state === null ? [] : ["--state={$state}"]),
                ...($this->option('force') ? ['--force'] : []),
                ...array_map(fn (string $set): string => "--set={$set}", (array) $this->option('set')),
            ], $this->writeOutput(...))
            ->exitCode() ?? self::FAILURE;
    }

    /** @return string[]|null Module names on Packagist the app doesn't require yet; null when it has them all. */
    private function pick(): ?array
    {
        $listed = Http::timeout(10)->get('https://packagist.org/packages/list.json?type=saucebase-module&fields[]=abandoned')->json('packages') ?? [];
        $required = array_keys(json_decode((string) @file_get_contents(base_path('composer.json')), true)['require'] ?? []);

        $options = collect($listed)
            ->reject(fn (array $package) => ! empty($package['abandoned']))
            ->keys()
            ->diff($required)
            ->mapWithKeys(fn (string $package) => [Str::after($package, '/') => Str::headline(Str::after($package, '/'))])
            ->all();

        if ($options === []) {
            return $listed === [] ? [] : null;
        }

        return multiselect('Which modules would you like to install?', $options);
    }
}
