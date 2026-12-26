<?php

namespace Saucebase\Core\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;
use Saucebase\Core\Console\Traits\InstallsSaucebasePackages;
use Saucebase\Core\ModuleTaskfile;
use Saucebase\Core\ProjectConfig;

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

        // The developer's own work: never moved, and Composer's plugin refuses to delete it
        // once it has already rewritten composer.json.
        $folder = base_path("modules/{$module}");

        if (is_link($folder) || file_exists("{$folder}/.git")) {
            $this->components->error("modules/{$module} is your own checkout, so it is yours to remove: composer remove {$package}, delete the folder, then composer dump-autoload.");

            return self::FAILURE;
        }

        // Composer also removes what only this module required, through any package in between,
        // and would leave its patches and folder behind. So it is asked what it would remove.
        $dryRun = Process::path(base_path())->forever()->run(['composer', 'remove', $package, '--dry-run', '--no-ansi', '--no-interaction', '--no-scripts']);

        if ($dryRun->failed()) {
            $this->components->error('Nothing was changed. Composer could not work out the removal: '.trim($dryRun->errorOutput()));

            return self::FAILURE;
        }

        preg_match_all('/^\s*- Removing (\S+)/m', $dryRun->output().$dryRun->errorOutput(), $removing);
        $others = array_diff(array_intersect($removing[1], array_column($this->lockedPackages(), 'name')), [$package]);

        if ($others !== []) {
            $this->components->error("Composer would also remove what only {$module} requires. Decide about each first; to keep one: ".implode(', ', array_map(
                fn (string $name): string => "composer require {$name}",
                $others,
            )).'.');

            return self::FAILURE;
        }

        // Worked on from a copy: Composer deletes the module, patch files included, and they
        // are needed again to put the app back when it then fails.
        $copies = sys_get_temp_dir().'/saucebase-patches-'.uniqid();
        rescue(fn () => (new Filesystem)->copyDirectory("{$folder}/patches", $copies), report: false);
        $patches = glob("{$copies}/*.patch") ?: [];

        try {
            // A patch that was not copied would never be checked.
            if (count($patches) !== count(glob("{$folder}/patches/*.patch") ?: [])) {
                $this->components->error("Nothing was changed. The patches in modules/{$module}/patches could not be read.");

                return self::FAILURE;
            }

            return $this->remove($module, $package, $patches);
        } finally {
            (new Filesystem)->deleteDirectory($copies);
        }
    }

    /** @param  string[]  $patches  Copies of the module's patches, in the order they were applied. */
    private function remove(string $module, string $package, array $patches): int
    {
        // Last applied, first reversed, each checked in turn: two patches can touch the same
        // lines, and the earlier one then reverses only once the later one is off.
        $reversed = $stuck = [];

        foreach (array_reverse($patches) as $patch) {
            if ($this->gitApply($patch, '--reverse', '--check') && $this->gitApply($patch, '--reverse')) {
                $reversed[] = $patch;
            } else {
                $stuck[] = "{$module}/patches/".basename($patch);
            }
        }

        // Removing a module whose patch stays leaves app code naming classes that are gone.
        if ($stuck !== [] && ! $this->option('force')) {
            $back = $this->reapply($reversed);

            $this->components->error(($back ? 'Nothing was changed. ' : '').'These patches can no longer be reversed, because the files they changed have changed since (a formatter is enough): '.implode(', ', $stuck).'. Undo their changes by hand, then run this again with --force.'
                .($back ? '' : " The module's other patches are off: php artisan saucebase:module-setup {$module} puts them back."));

            return self::FAILURE;
        }

        $saved = collect(['composer.json', 'composer.lock'])
            ->mapWithKeys(fn (string $file): array => [base_path($file) => @file_get_contents(base_path($file))]);

        // Without its scripts: they boot the app, and core refuses to boot with a module
        // folder Composer no longer autoloads. They run below, once the folder is gone.
        if (! $this->composer('remove', $package, '--no-interaction', '--no-scripts')) {
            // Composer writes both files before it fails, and does not always put them back.
            $saved->filter(fn (string|false $contents): bool => $contents !== false)
                ->each(fn (string $contents, string $path) => file_put_contents($path, $contents));
            $installed = $this->composer('install', '--no-interaction', '--no-scripts');
            $back = $this->reapply($reversed);

            $this->components->error('Composer could not remove the module. composer.json and composer.lock '.($back ? 'and its patches ' : '').'are back as they were.'
                .($installed ? '' : ' Composer could not reinstall vendor/ from them. Run: composer install')
                .($back ? '' : " Its patches are not: php artisan saucebase:module-setup {$module}"));

            return self::FAILURE;
        }

        ModuleTaskfile::remove($module);

        // Left on the list, it would have Composer warn about it on every update.
        $config = app(ProjectConfig::class);
        if (in_array($module, $config->skippedUpdates(), true)) {
            $config->setSkippedUpdates(array_diff($config->skippedUpdates(), [$module]));
        }

        if (! $this->clearFolder($module)) {
            $this->components->error("{$module} is out of Composer, but modules/{$module} could not be moved away. Delete the folder, then run: composer dump-autoload");

            return self::FAILURE;
        }

        // The scripts `composer remove` would have run. The first clears Laravel's cached
        // list of packages, which still names the module's provider.
        // Only those the app defines: Composer skips an event with no script, but fails when
        // asked for one by name.
        $defined = json_decode((string) @file_get_contents(base_path('composer.json')), true)['scripts'] ?? [];

        $scripts = array_values(array_intersect(['post-autoload-dump', 'post-update-cmd'], array_keys($defined)));

        foreach ($scripts as $index => $script) {
            if (! $this->composer('run-script', $script, '--no-interaction')) {
                // The failed one and those after it: all of what Composer would have run.
                $this->components->error("{$module} is removed, but the app's {$script} script failed. Once fixed, run: ".implode(' && ', array_map(
                    fn (string $left): string => "composer run-script {$left}",
                    array_slice($scripts, $index),
                )));

                return self::FAILURE;
            }
        }

        // What `saucebase:module-setup` copied from the module's resources/assets.
        (new Filesystem)->deleteDirectory(public_path('modules/'.Str::kebab($module)));

        $this->components->info("Removed {$module}. Its tables and settings are still in the database.");

        foreach ($stuck as $patch) {
            $this->components->warn("{$patch} was not reversed. Undo its change by hand.");
        }

        $this->components->bulletList(['Then update the frontend: npm install && npm run build']);

        return self::SUCCESS;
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

    /** @param  string[]  $reversed  In the order they were reversed. */
    private function reapply(array $reversed): bool
    {
        return ! in_array(false, array_map(fn (string $patch): bool => $this->gitApply($patch), array_reverse($reversed)), true);
    }

    private function gitApply(string $patch, string ...$flags): bool
    {
        return Process::path(base_path())->run(['git', 'apply', '--whitespace=nowarn', ...$flags, $patch])->successful();
    }
}
