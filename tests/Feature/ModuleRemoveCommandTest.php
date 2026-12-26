<?php

namespace Saucebase\Core\Tests\Feature;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;
use Saucebase\Core\Tests\TestCase;

/**
 * `saucebase:module-remove` undoes what installing a module did to the app, then has
 * Composer remove it. The module's tables stay.
 */
class ModuleRemoveCommandTest extends TestCase
{
    private Filesystem $files;

    private string $appPath;

    private const TASKFILE = "includes:\n    # ── BEGIN MODULES\n    auth:\n        taskfile: ./modules/auth/Taskfile.yml\n        optional: true\n    guide:\n        taskfile: ./modules/guide/Taskfile.yml\n        optional: true\n    # ── END MODULES\n\ntasks:\n    # kept\n";

    private const COMPOSER = '{"require": {"saucebase/auth": "*", "saucebase/api-tokens": "*", "saucebase/guide": "*"}, "scripts": {"post-autoload-dump": [], "post-update-cmd": []}}';

    protected function setUp(): void
    {
        parent::setUp();

        $this->files = new Filesystem;
        $this->appPath = sys_get_temp_dir().'/saucebase-module-remove-'.uniqid();
        $this->files->ensureDirectoryExists($this->appPath.'/modules/guide/patches');
        $this->files->put($this->appPath.'/Taskfile.yml', self::TASKFILE);
        $this->files->put($this->appPath.'/composer.lock', (string) json_encode(['packages' => [
            ['name' => 'saucebase/auth', 'type' => 'saucebase-module', 'require' => ['saucebase/core' => '*']],
            ['name' => 'saucebase/api-tokens', 'type' => 'saucebase-module', 'require' => ['saucebase/auth' => '*']],
            ['name' => 'saucebase/guide', 'type' => 'saucebase-module', 'require' => ['saucebase/core' => '*']],
        ]]));
        $this->files->put($this->appPath.'/composer.json', self::COMPOSER);
        $this->app->setBasePath($this->appPath);
    }

    protected function tearDown(): void
    {
        $this->files->deleteDirectory($this->appPath);

        parent::tearDown();
    }

    /** Composer, as the module installer plugin leaves the app: the module's folder gone. */
    private function composerRemoves(string $module): void
    {
        Process::fake(function (PendingProcess $process) use ($module) {
            if ($process->command[0] === 'composer' && ! in_array('--dry-run', $process->command, true)) {
                $this->files->deleteDirectory("{$this->appPath}/modules/{$module}");
            }

            return Process::result();
        });
    }

    public function test_composer_removes_the_module_and_its_taskfile_entry_goes(): void
    {
        $this->composerRemoves('guide');

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('npm install')
            ->assertSuccessful();

        // Without its scripts: they boot the app, which refuses a module folder Composer no
        // longer autoloads. They run once the folder is gone.
        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'remove', 'saucebase/guide', '--no-interaction', '--no-scripts']);
        // The scripts `composer remove` would have run: the first clears Laravel's cached list of packages.
        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'run-script', 'post-autoload-dump', '--no-interaction']);
        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'run-script', 'post-update-cmd', '--no-interaction']);

        $taskfile = file_get_contents($this->appPath.'/Taskfile.yml');
        $this->assertStringNotContainsString('guide', $taskfile);
        $this->assertStringContainsString("    auth:\n        taskfile: ./modules/auth/Taskfile.yml\n        optional: true\n    # ── END MODULES\n\ntasks:\n    # kept\n", $taskfile);
    }

    public function test_a_removed_module_leaves_the_list_of_skipped_updates(): void
    {
        $this->files->put($this->appPath.'/saucebase.json', '{"framework": "vue", "skip-updates": ["auth", "guide"]}');
        $this->composerRemoves('guide');

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertSuccessful();

        $this->assertSame(
            ['framework' => 'vue', 'skip-updates' => ['auth']],
            json_decode($this->files->get($this->appPath.'/saucebase.json'), true),
        );
    }

    public function test_the_modules_patches_are_reversed_first(): void
    {
        $patch = $this->appPath.'/modules/guide/patches/user.patch';
        $this->files->put($patch, '');
        $order = [];
        Process::fake(function (PendingProcess $p) use (&$order) {
            $order[] = implode(' ', array_slice($p->command, 0, 2)).(in_array('--check', $p->command, true) ? ' --check' : '');

            return Process::result();
        });

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertSuccessful();

        $this->assertSame(['composer remove', 'git apply --check', 'git apply', 'composer remove', 'composer run-script', 'composer run-script'], $order);
        Process::assertRan(fn (PendingProcess $p) => array_slice($p->command, 0, 4) === ['git', 'apply', '--whitespace=nowarn', '--reverse'] && basename($p->command[4]) === 'user.patch');
    }

    /**
     * A formatter that sorted the imports is enough for a patch to stop reversing. Removing
     * the module anyway leaves app code naming classes that are gone, so nothing is touched.
     */
    public function test_a_patch_that_no_longer_reverses_stops_the_removal_before_anything_changes(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/user.patch', '');
        Process::fake(fn (PendingProcess $p) => $p->command[0] === 'git' ? Process::result(exitCode: 1) : Process::result());

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('guide/patches/user.patch')
            ->assertFailed();

        Process::assertRanTimes(fn (PendingProcess $p) => $p->command[0] === 'git', 1);
        Process::assertNotRan(fn (PendingProcess $p) => $p->command[0] === 'composer' && ! in_array('--dry-run', $p->command, true));
        $this->assertSame(self::TASKFILE, file_get_contents($this->appPath.'/Taskfile.yml'));
    }

    public function test_force_removes_it_anyway_and_names_the_patch_to_undo_by_hand(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/user.patch', '');
        Process::fake(fn (PendingProcess $p) => $p->command[0] === 'git' ? Process::result(exitCode: 1) : Process::result());

        $this->artisan('saucebase:module-remove', ['module' => 'guide', '--force' => true])
            ->expectsOutputToContain('guide/patches/user.patch')
            ->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command[0] === 'composer' && $p->command[1] === 'remove');
    }

    /** Patches are applied in name order, so they come off in the opposite one. */
    public function test_patches_are_reversed_last_first(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/1-user.patch', '');
        $this->files->put($this->appPath.'/modules/guide/patches/2-routes.patch', '');
        $reversed = [];
        Process::fake(function (PendingProcess $p) use (&$reversed) {
            if ($p->command[0] === 'git' && ! in_array('--check', $p->command, true)) {
                $reversed[] = basename((string) end($p->command));
            }

            return Process::result();
        });

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertSuccessful();

        $this->assertSame(['2-routes.patch', '1-user.patch'], $reversed);
    }

    public function test_a_module_another_one_requires_is_not_removed(): void
    {
        Process::fake();

        $this->artisan('saucebase:module-remove', ['module' => 'auth'])
            ->expectsOutputToContain('api-tokens')
            ->assertFailed();

        Process::assertNothingRan();
        $this->assertSame(self::TASKFILE, file_get_contents($this->appPath.'/Taskfile.yml'));
    }

    public function test_a_module_that_is_not_installed_is_refused(): void
    {
        Process::fake();

        $this->artisan('saucebase:module-remove', ['module' => 'billing'])->assertFailed();

        Process::assertNothingRan();
    }

    /**
     * Composer writes composer.json and the lock before it fails: both are put back, and the
     * patches too. By then Composer may have deleted the module, patch files included, so they
     * are put back from a copy taken first.
     */
    public function test_when_composer_fails_the_app_is_put_back_as_it_was(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/user.patch', 'the patch');
        $lock = file_get_contents($this->appPath.'/composer.lock');
        $reapplied = [];
        Process::fake(function (PendingProcess $p) use (&$reapplied) {
            if ($p->command[0] === 'composer' && $p->command[1] === 'remove' && ! in_array('--dry-run', $p->command, true)) {
                $this->files->put($this->appPath.'/composer.json', '{}');
                $this->files->put($this->appPath.'/composer.lock', '{}');
                $this->files->deleteDirectory($this->appPath.'/modules/guide');

                return Process::result(exitCode: 2);
            }

            if ($p->command[0] === 'git' && ! in_array('--reverse', $p->command, true)) {
                $reapplied[] = @file_get_contents((string) end($p->command));
            }

            return Process::result();
        });

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('are back as they were')
            ->assertFailed();

        $this->assertSame(self::COMPOSER, file_get_contents($this->appPath.'/composer.json'));
        $this->assertSame($lock, file_get_contents($this->appPath.'/composer.lock'));
        $this->assertSame(self::TASKFILE, file_get_contents($this->appPath.'/Taskfile.yml'));
        $this->assertSame(['the patch'], $reapplied);
        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'install', '--no-interaction', '--no-scripts']);
    }

    public function test_a_patch_that_cannot_be_put_back_after_composer_fails_is_named(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/user.patch', '');
        Process::fake(fn (PendingProcess $p) => match (true) {
            $p->command[0] === 'composer' && $p->command[1] === 'remove' && ! in_array('--dry-run', $p->command, true) => Process::result(exitCode: 2),
            $p->command[0] === 'git' && ! in_array('--reverse', $p->command, true) => Process::result(exitCode: 1),
            default => Process::result(),
        });

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('saucebase:module-setup guide')
            ->assertFailed();
    }

    /**
     * Two patches of one module can touch the same lines: the earlier one reverses only once
     * the later one is off. So each is checked in turn, not all against the patched files.
     */
    public function test_a_patch_that_reverses_only_after_a_later_one_is_reversed_in_turn(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/1-user.patch', '');
        $this->files->put($this->appPath.'/modules/guide/patches/2-user.patch', '');
        $laterIsOff = false;
        Process::fake(function (PendingProcess $p) use (&$laterIsOff) {
            if ($p->command[0] !== 'git') {
                return Process::result();
            }

            $patch = basename((string) end($p->command));
            $laterIsOff = $laterIsOff || ($patch === '2-user.patch' && ! in_array('--check', $p->command, true));

            return Process::result(exitCode: $patch === '1-user.patch' && ! $laterIsOff ? 1 : 0);
        });

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertSuccessful();
    }

    /** One patch is off when the next turns out stuck: it is put back, so nothing has changed. */
    public function test_a_stuck_patch_puts_back_the_ones_already_reversed(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/1-user.patch', '');
        $this->files->put($this->appPath.'/modules/guide/patches/2-routes.patch', '');
        Process::fake(fn (PendingProcess $p) => Process::result(
            exitCode: $p->command[0] === 'git' && basename((string) end($p->command)) === '1-user.patch' ? 1 : 0,
        ));

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('guide/patches/1-user.patch')
            ->assertFailed();

        Process::assertRan(fn (PendingProcess $p) => $p->command[0] === 'git' && ! in_array('--reverse', $p->command, true) && basename((string) end($p->command)) === '2-routes.patch');
        Process::assertNotRan(fn (PendingProcess $p) => $p->command[0] === 'composer' && ! in_array('--dry-run', $p->command, true));
    }

    /** A module of another vendor is removed by the name Composer knows it by. */
    public function test_the_package_is_removed_by_its_locked_name(): void
    {
        $this->files->put($this->appPath.'/composer.lock', (string) json_encode(['packages' => [
            ['name' => 'acme/guide', 'type' => 'saucebase-module', 'require' => []],
        ]]));
        $this->files->put($this->appPath.'/composer.json', '{"require": {"acme/guide": "*"}}');
        $this->composerRemoves('guide');

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'remove', 'acme/guide', '--no-interaction', '--no-scripts']);
    }

    /**
     * Composer also removes what only the removed module required, through any package in
     * between. Its patches and folder would stay behind, so Composer is asked first what it
     * would remove, and the developer decides.
     */
    public function test_a_module_that_would_take_another_with_it_is_not_removed(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/user.patch', '');
        Process::fake(fn (PendingProcess $p) => in_array('--dry-run', $p->command, true)
            ? Process::result(errorOutput: "  - Removing saucebase/guide (1.0.0)\n  - Removing acme/bridge (1.0.0)\n  - Removing saucebase/auth (v3.10.5)\n")
            : Process::result());

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('composer require saucebase/auth')
            ->assertFailed();

        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'remove', 'saucebase/guide', '--dry-run', '--no-ansi', '--no-interaction', '--no-scripts']);
        Process::assertRanTimes(fn () => true, 1);
    }

    public function test_when_composer_cannot_say_what_it_would_remove_nothing_changes(): void
    {
        $this->files->put($this->appPath.'/modules/guide/patches/user.patch', '');
        Process::fake(fn () => Process::result(exitCode: 2));

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertFailed();

        Process::assertRanTimes(fn () => true, 1);
    }

    /** A patch that was not copied would never be checked, and the module would go with it still applied. */
    public function test_a_patch_that_cannot_be_copied_stops_the_removal(): void
    {
        symlink($this->appPath.'/nowhere', $this->appPath.'/modules/guide/patches/broken.patch');
        Process::fake();

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('Nothing was changed')
            ->assertFailed();

        Process::assertNotRan(fn (PendingProcess $p) => $p->command[0] === 'git' || ! in_array('--dry-run', $p->command, true));
    }

    /** `saucebase:module-setup` copied the module's assets to public/modules: they go with it. */
    public function test_the_modules_published_assets_are_removed(): void
    {
        $this->files->ensureDirectoryExists($this->appPath.'/public/modules/guide');
        $this->files->put($this->appPath.'/public/modules/guide/logo.svg', '');
        $this->files->ensureDirectoryExists($this->appPath.'/public/modules/auth');
        $this->composerRemoves('guide');

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertSuccessful();

        $this->assertDirectoryDoesNotExist($this->appPath.'/public/modules/guide');
        $this->assertDirectoryExists($this->appPath.'/public/modules/auth');
    }

    /** Composer skips an event the app has no script for; asked for by name, it fails. */
    public function test_only_the_scripts_the_app_defines_are_run(): void
    {
        $this->files->put($this->appPath.'/composer.json', '{"require": {"saucebase/guide": "*"}, "scripts": {"post-autoload-dump": []}}');
        $this->composerRemoves('guide');

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])->assertSuccessful();

        Process::assertRan(fn (PendingProcess $p) => $p->command === ['composer', 'run-script', 'post-autoload-dump', '--no-interaction']);
        Process::assertNotRan(fn (PendingProcess $p) => in_array('post-update-cmd', $p->command, true));
    }

    /** The scripts rebuild what the app boots from: a failure there is not a success. */
    public function test_a_failing_composer_script_fails_the_command(): void
    {
        Process::fake(fn (PendingProcess $p) => $p->command[1] === 'run-script' ? Process::result(exitCode: 1) : Process::result());
        $this->files->deleteDirectory($this->appPath.'/modules/guide');

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('composer run-script post-autoload-dump && composer run-script post-update-cmd')
            ->assertFailed();
    }

    /**
     * Composer keeps a folder it was told to keep, or one the app's own `modules/*`
     * repository resolved. Left there, the app no longer boots.
     */
    public function test_a_folder_composer_left_in_place_is_moved_to_the_backups(): void
    {
        $this->files->put($this->appPath.'/modules/guide/composer.json', '{}');
        Process::fake();

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('storage/app/module-backups')
            ->assertSuccessful();

        $this->assertDirectoryDoesNotExist($this->appPath.'/modules/guide');
        $this->assertCount(1, $backups = glob($this->appPath.'/storage/app/module-backups/guide-*'));
        $this->assertFileExists($backups[0].'/composer.json');
    }

    /**
     * A git checkout is the developer's own work: it is never moved, and Composer's plugin
     * refuses to delete it half-way through. So it is refused before anything changes.
     */
    public function test_a_git_checkout_is_refused_before_anything_changes(): void
    {
        $this->files->ensureDirectoryExists($this->appPath.'/modules/guide/.git');
        Process::fake();

        $this->artisan('saucebase:module-remove', ['module' => 'guide'])
            ->expectsOutputToContain('composer remove saucebase/guide')
            ->assertFailed();

        $this->assertDirectoryExists($this->appPath.'/modules/guide/.git');
        Process::assertNothingRan();
    }
}
