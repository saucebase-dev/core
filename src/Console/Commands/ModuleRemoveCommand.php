<?php

namespace Saucebase\Core\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Process;
use Saucebase\Core\Console\Traits\InstallsSaucebasePackages;
use Saucebase\Core\ModuleTaskfile;

/**
 * Removes a module from the application: reverses its patches, has Composer remove it,
 * and takes it out of the Taskfile. Its tables and settings stay in the database.
 */
class ModuleRemoveCommand extends Command
{
    use InstallsSaucebasePackages;

    protected $signature = 'saucebase:module-remove {module : Module name (billing)}
        {--force : Remove it even when a patch can no longer be reversed}';

    protected $description = 'Remove a Saucebase module from this application';

    public function handle(): int
    {
        $module = $this->argument('module');
        $locked = $this->lockedModules();

        if (! isset($locked[$module])) {
            $this->components->error("The {$module} module is not installed.");

            return self::FAILURE;
        }

        $package = $this->lockedPackages()[$module]['name'];
        $dependents = array_keys(array_filter($locked, fn (array $requires): bool => in_array($module, $requires, true)));

        if ($dependents !== []) {
            $this->components->error("Remove what needs {$module} first: ".implode(', ', $dependents).'.');

            return self::FAILURE;
        }

        // Composer also removes what only this module required, and would leave its patches
        // and folder behind.
        if (($orphans = $this->orphans($module, $locked)) !== []) {
            $this->components->error("Composer would also remove what only {$module} requires. Decide about each first; to keep one: ".implode(', ', array_map(
                fn (string $orphan): string => 'composer require '.$this->lockedPackages()[$orphan]['name'],
                $orphans,
            )).'.');

            return self::FAILURE;
        }

        // The developer's own work: never moved, and Composer's plugin refuses to delete it
        // once it has already rewritten composer.json.
        $folder = base_path("modules/{$module}");

        if (is_link($folder) || file_exists("{$folder}/.git")) {
            $this->components->error("modules/{$module} is your own checkout, so it is yours to remove: composer remove {$package}, delete the folder, then composer dump-autoload.");

            return self::FAILURE;
        }

        // Last applied, first reversed. All checked before any is reversed: removing a module
        // whose patch stays leaves app code naming classes that are gone.
        $patches = array_reverse(glob("{$folder}/patches/*.patch") ?: []);
        $stuck = array_values(array_filter($patches, fn (string $patch): bool => ! $this->gitApply($patch, '--reverse', '--check')));
        $named = array_map(fn (string $patch): string => "{$module}/patches/".basename($patch), $stuck);

        if ($stuck !== [] && ! $this->option('force')) {
            $this->components->error('Nothing was changed. These patches can no longer be reversed, because the files they changed have changed since (a formatter is enough): '.implode(', ', $named).'. Undo their changes by hand, then run this again with --force.');

            return self::FAILURE;
        }

        $reversed = array_values(array_filter(array_diff($patches, $stuck), fn (string $patch): bool => $this->gitApply($patch, '--reverse')));
        $saved = collect(['composer.json', 'composer.lock'])
            ->mapWithKeys(fn (string $file): array => [base_path($file) => @file_get_contents(base_path($file))]);

        // Without its scripts: they boot the app, and core refuses to boot with a module
        // folder Composer no longer autoloads. They run below, once the folder is gone.
        if (! $this->composer('remove', $package, '--no-interaction', '--no-scripts')) {
            // Composer writes both files before it fails, and does not always put them back.
            $saved->filter(fn (string|false $contents): bool => $contents !== false)
                ->each(fn (string $contents, string $path) => file_put_contents($path, $contents));
            array_map(fn (string $patch): bool => $this->gitApply($patch), array_reverse($reversed));
            $installed = $this->composer('install', '--no-interaction', '--no-scripts');

            $this->components->error('Composer could not remove the module. composer.json, composer.lock and its patches are back as they were.'
                .($installed ? '' : ' Composer could not reinstall vendor/ from them. Run: composer install'));

            return self::FAILURE;
        }

        ModuleTaskfile::remove($module);

        if (! $this->clearFolder($module)) {
            $this->components->error("{$module} is out of Composer, but modules/{$module} could not be moved away. Delete the folder, then run: composer dump-autoload");

            return self::FAILURE;
        }

        // The scripts `composer remove` would have run. The first clears Laravel's cached
        // list of packages, which still names the module's provider.
        if (! $this->composer('run-script', 'post-autoload-dump', '--no-interaction')
            || ! $this->composer('run-script', 'post-update-cmd', '--no-interaction')) {
            $this->components->error("{$module} is removed, but Composer's scripts failed. Run: composer dump-autoload");

            return self::FAILURE;
        }

        $this->components->info("Removed {$module}. Its tables and settings are still in the database.");

        foreach ($named as $patch) {
            $this->components->warn("{$patch} was not reversed. Undo its change by hand.");
        }

        $this->components->bulletList(['Then update the frontend: npm install && npm run build']);

        return self::SUCCESS;
    }

    /**
     * The modules only this one needs: not required by the app itself, nor by another module.
     *
     * @param  array<string, string[]>  $locked
     * @return string[]
     */
    private function orphans(string $module, array $locked): array
    {
        $root = json_decode((string) @file_get_contents(base_path('composer.json')), true) ?? [];
        $own = array_keys(($root['require'] ?? []) + ($root['require-dev'] ?? []));

        return array_values(array_filter($locked[$module], fn (string $required): bool => isset($locked[$required])
            && ! in_array($this->lockedPackages()[$required]['name'], $own, true)
            && array_keys(array_filter($locked, fn (array $requires): bool => in_array($required, $requires, true))) === [$module]));
    }

    /**
     * Composer keeps a module's folder when it was told to (`module-delete-on-remove`), or
     * when the app's own `modules/*` repository resolved it. It is moved to the backups,
     * never deleted: the code in it may be the developer's own changes.
     */
    private function clearFolder(string $module): bool
    {
        $folder = base_path("modules/{$module}");

        if (! is_dir($folder)) {
            return true;
        }

        $backup = 'storage/app/module-backups/'.$module.'-'.date('Ymd-His');
        (new Filesystem)->ensureDirectoryExists(dirname(base_path($backup)));

        // Fails across volumes, as when storage/ is a link to a shared disk.
        if (! @rename($folder, base_path($backup))) {
            return false;
        }

        $this->components->info("Composer kept modules/{$module}: moved to {$backup}.");

        return true;
    }

    private function composer(string ...$arguments): bool
    {
        return Process::path(base_path())->forever()->run(['composer', ...$arguments], $this->writeOutput(...))->successful();
    }

    private function gitApply(string $patch, string ...$flags): bool
    {
        return Process::path(base_path())->run(['git', 'apply', '--whitespace=nowarn', ...$flags, $patch])->successful();
    }
}
