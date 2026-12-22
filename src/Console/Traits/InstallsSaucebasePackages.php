<?php

namespace Saucebase\Core\Console\Traits;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Str;
use Symfony\Component\Console\Terminal;
use Symfony\Component\Process\Process as SymfonyProcess;

/**
 * The steps `saucebase:module-install` and `saucebase:template-install` share:
 * require with Composer, read what it locked, then set up in a new process.
 */
trait InstallsSaucebasePackages
{
    /**
     * Composer reverts its own failures, but not one in a plugin or script after it wrote
     * the lock: composer.json, composer.lock and modules/ are put back here either way.
     *
     * @param  string[]  $packages  vendor/name
     * @return string|null Null once installed; otherwise Composer's reason and what the failure left, for the error.
     */
    protected function requirePackages(array $packages): ?string
    {
        $saved = collect(['composer.json', 'composer.lock'])
            ->mapWithKeys(fn (string $file) => [base_path($file) => @file_get_contents(base_path($file))]);
        $modules = $this->moduleFolders();

        // Composer wraps an exception at the terminal's width: told which, it can be unwrapped.
        $columns = (new Terminal)->getWidth();
        $required = Process::path(base_path())->forever()->env(['COLUMNS' => (string) $columns])
            ->run(['composer', 'require', ...$packages, '--no-interaction'], $this->writeOutput(...));

        if ($required->successful()) {
            return null;
        }

        $saved->filter(fn ($contents) => $contents !== false)
            ->each(fn (string $contents, string $path) => file_put_contents($path, $contents));

        // vendor/, a module Composer upgraded, and the generated autoloader still follow the
        // new lock: installing from the restored one puts them back with it.
        $reinstalled = $saved[base_path('composer.lock')] === false
            || Process::path(base_path())->forever()->run(['composer', 'install', '--no-interaction'], $this->writeOutput(...))->successful();

        // Folders this run unpacked: left behind, core refuses to boot (UnloadableModules).
        foreach (array_diff($this->moduleFolders(), $modules) as $folder) {
            (new Filesystem)->deleteDirectory(base_path("modules/{$folder}"));
        }

        return $this->composerReason($required->errorOutput(), $columns).($reinstalled
            ? 'Nothing was changed: composer.json, composer.lock and modules/ are back as they were.'
            : 'composer.json, composer.lock and modules/ are back as they were, but Composer could not reinstall vendor/ from them. Run: composer install');
    }

    /**
     * Why Composer failed, on one line and ending in a space, or '' when it did not say.
     * Its stderr also holds its progress and usage, so only the part that explains is kept.
     */
    private function composerReason(string $stderr, int $columns): string
    {
        $stderr = (string) preg_replace('/\e\[[0-9;]*m/', '', $stderr);

        if (preg_match_all('/^In .+ line (?:\d+|n\/a):\R((?: {2}.*\R)+)/m', $stderr, $exceptions)) {
            // Symfony Console's box: two spaces each side, cut at the width even mid-word.
            $reason = collect(explode("\n", implode("\n", $exceptions[1])))
                ->map(fn (string $row): string => rtrim(substr($row, 2)))
                ->map(fn (string $row): string => mb_strwidth($row) === $columns - 5 ? $row : "{$row} ")
                ->implode('');
        } elseif (preg_match('/^Your requirements could not be resolved.*?(?=^Installation failed, reverting|\z)/ms', $stderr, $conflict)) {
            $reason = $conflict[0];
        } else {
            $reason = collect(explode("\n", $stderr))
                ->reject(fn (string $line): bool => trim($line) === '' || preg_match('/^(require \[|Installation failed, reverting|Stack trace:|#\d+ )/', $line) === 1)
                ->take(-3)->implode(' ');
        }

        // Composer hides most credentials itself, but not what a plugin or script prints.
        $reason = Str::squish((string) preg_replace(
            ['#://[^/\s]+@#', '/([?&][\w-]*(?:token|key|secret|password)=)[^&\s\'"]+/i'],
            ['://***@', '$1***'],
            $reason,
        ));

        // A conflict can list hundreds of versions; all of it is in the output above.
        return $reason === '' ? '' : Str::finish(Str::limit($reason, 1000), '.').' ';
    }

    /** @return string[] */
    private function moduleFolders(): array
    {
        return array_map('basename', glob(base_path('modules/*'), GLOB_ONLYDIR) ?: []);
    }

    /**
     * A new process, the first to load the packages Composer just installed.
     * TTY, so a module's own install command can ask its questions.
     *
     * `--configure`: these modules are being installed now, so their install settings
     * are set (a template's `configure`, the `--set` flags, then prompts). A plain re-run of
     * `saucebase:module-setup` leaves settings an admin may have changed since alone.
     *
     * @param  string[]  $modules  In the order to set them up.
     */
    protected function runSetup(array $modules, ?string $state, bool $force): bool
    {
        $settings = array_map(fn (string $set) => "--set={$set}", (array) $this->option('set'));

        return Process::path(base_path())->forever()->tty(SymfonyProcess::isTtySupported() && $this->input->isInteractive())
            ->run([PHP_BINARY, 'artisan', 'saucebase:module-setup', ...$modules, ...($state ? ["--state={$state}"] : []), ...($force ? ['--force'] : []), '--configure', ...$settings], $this->writeOutput(...))
            ->successful();
    }

    /**
     * The state's seeders, in a new process for the same reason as setup.
     *
     * @param  string[]  $modules
     */
    protected function seedState(array $modules, string $state, bool $force): bool
    {
        return Process::path(base_path())->forever()->tty(SymfonyProcess::isTtySupported() && $this->input->isInteractive())
            ->run([PHP_BINARY, 'artisan', 'modules:seed', ...array_map(fn (string $module) => "--module={$module}", $modules), "--state={$state}", ...($force ? ['--force'] : [])], $this->writeOutput(...))
            ->successful();
    }

    /** @return array<string, array<string, mixed>> Each Saucebase module or template in composer.lock, by short name. */
    protected function lockedPackages(): array
    {
        return collect(json_decode((string) @file_get_contents(base_path('composer.lock')), true)['packages'] ?? [])
            ->whereIn('type', ['saucebase-module', 'saucebase-template'])
            ->keyBy(fn (array $package): string => Str::after($package['name'], '/'))
            ->all();
    }

    /** @return array<string, string[]> Each Saucebase module or template in composer.lock => the modules it requires. */
    protected function lockedModules(): array
    {
        $packages = $this->lockedPackages();
        $names = array_column($packages, 'name');

        return collect($packages)->map(fn (array $package): array => collect(array_keys($package['require'] ?? []))
            ->intersect($names)
            ->map(fn (string $name): string => Str::after($name, '/'))
            ->values()
            ->all())->all();
    }

    private function writeOutput(string $type, string $output): void
    {
        $this->output->write($output);
    }
}
